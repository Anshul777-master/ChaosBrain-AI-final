import json
import re
import httpx
from typing import Dict, Any
from sqlalchemy.orm import Session
from app.models.simulation import SimulationRun, RemediationRecord
from app.remediation.rule_based import rule_based_remediation
from app.services.patch_validation import validate_patch
from app.core.config import settings


def _llm_remediation(result: Dict[str, Any], language: str) -> Dict[str, Any] | None:
    """Generate a structured remediation through an OpenAI-compatible API.

    Returns None on any provider/configuration/validation failure so the safe,
    deterministic rule-based generator remains available as a fallback.
    """
    if not (settings.llm_provider and settings.llm_api_key and settings.llm_model):
        return None
    lang = language if language in {"python", "javascript", "java"} else "python"
    base = settings.llm_base_url.rstrip("/")
    endpoint = base if base.endswith("/chat/completions") else base + "/chat/completions"
    context = {
        "experiment": result.get("experiment", {}),
        "initial_failure": result.get("initial_failure"),
        "node_statuses": result.get("node_statuses", {}),
        "affected_nodes": result.get("affected_nodes", []),
        "impact": result.get("impact", {}),
        "propagation_path": result.get("propagation_path", []),
    }
    prompt = (
        "You are a cautious site-reliability engineering assistant. Use only the supplied "
        "simulation evidence. Return one JSON object with keys: failure_description, root_cause, "
        "affected_components (array of strings), recommendation, patch_language, patch_text, "
        "expected_improvement. The patch language must be " + lang + ". Do not invent measured "
        "results or claim a patch was deployed. Generate a reviewable example patch only; "
        "never include secrets, destructive commands, or automatic deployment. Keep patch_text "
        "under 12000 characters.\nEvidence:\n" + json.dumps(context, ensure_ascii=False)
    )
    try:
        response = httpx.post(
            endpoint,
            headers={"Authorization": f"Bearer {settings.llm_api_key}", "Content-Type": "application/json"},
            json={"model": settings.llm_model, "temperature": 0.2, "response_format": {"type": "json_object"},
                  "messages": [{"role": "system", "content": "Return valid JSON only."}, {"role": "user", "content": prompt}]},
            timeout=max(3.0, min(float(settings.llm_timeout_sec), 45.0)),
        )
        response.raise_for_status()
        body = response.json()
        content = body["choices"][0]["message"]["content"]
        content = re.sub(r"^```(?:json)?\s*|\s*```$", "", content.strip(), flags=re.IGNORECASE)
        data = json.loads(content)
        required = {"failure_description", "root_cause", "affected_components", "recommendation", "patch_language", "patch_text", "expected_improvement"}
        if not required.issubset(data) or data["patch_language"] != lang:
            return None
        if not isinstance(data["patch_text"], str) or not data["patch_text"].strip() or len(data["patch_text"]) > 12000:
            return None
        if not isinstance(data["affected_components"], list) or len(data["affected_components"]) > 100:
            return None
        if any(not isinstance(item, str) or len(item) > 160 for item in data["affected_components"]):
            return None
        for key, limit in (("failure_description", 500), ("root_cause", 2000), ("recommendation", 3000), ("expected_improvement", 1000)):
            if not isinstance(data[key], str) or len(data[key]) > limit:
                return None
        data["source"] = "llm"
        return data
    except (httpx.HTTPError, KeyError, IndexError, TypeError, ValueError, json.JSONDecodeError):
        return None


class RemediationService:
    def generate(self, db: Session, run_id: int, language: str) -> RemediationRecord:
        run = db.query(SimulationRun).filter(SimulationRun.id == run_id).first()
        if not run:
            raise ValueError("Simulation run not found")
        result = json.loads(run.result_json or "{}")
        # Prefer a configured OpenAI-compatible LLM; retain deterministic fallback.
        data = _llm_remediation(result, language)
        if data is None:
            data = rule_based_remediation(result, language)

        validation = validate_patch(data["patch_language"], data["patch_text"])
        rec = RemediationRecord(
            run_id=run_id,
            source=data["source"],
            failure_description=data["failure_description"],
            root_cause=data["root_cause"],
            affected_components_json=json.dumps(data["affected_components"]),
            recommendation=data["recommendation"],
            patch_language=data["patch_language"],
            patch_text=data["patch_text"],
            expected_improvement=data["expected_improvement"],
            validation_status=validation["status"],
            validation_json=json.dumps(validation),
            approved=False,
        )
        db.add(rec)
        db.commit()
        db.refresh(rec)
        return rec

    def validate(self, db: Session, rec: RemediationRecord) -> RemediationRecord:
        validation = validate_patch(rec.patch_language, rec.patch_text)
        rec.validation_status = validation["status"]
        rec.validation_json = json.dumps(validation)
        db.commit()
        db.refresh(rec)
        return rec
