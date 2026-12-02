from fastapi import APIRouter
from app.schemas.website_test import WebsiteTestRequest  # not needed
from pydantic import BaseModel
from typing import Optional, Dict, Any
from app.services.chatbot_service import rule_based
from app.core.config import settings
import httpx

router = APIRouter(prefix="/api/chatbot", tags=["chatbot"])


class ChatRequest(BaseModel):
    message: str
    context: Optional[Dict[str, Any]] = None


@router.post("/ask")
def ask(req: ChatRequest):
    answer = rule_based(req.message, req.context)
    source = "rule-based-fallback"
    if settings.llm_provider.lower() in {"openai-compatible", "openai"} and settings.llm_api_key and settings.llm_model:
        try:
            system = "You are the ChaosBrain AI resilience assistant. Give concise, safe, actionable answers. Never suggest destructive testing or executing patches automatically."
            response = httpx.post(
                f"{settings.llm_base_url.rstrip('/')}/chat/completions",
                headers={"Authorization": f"Bearer {settings.llm_api_key}", "Content-Type": "application/json"},
                json={"model": settings.llm_model, "messages": [{"role":"system","content":system},{"role":"user","content":req.message}], "temperature":0.2},
                timeout=settings.llm_timeout_sec,
            )
            response.raise_for_status()
            answer = response.json()["choices"][0]["message"]["content"].strip()
            source = f"llm:{settings.llm_model}"
        except Exception:
            answer = "LLM provider unavailable. " + answer
            source = "rule-based-fallback (LLM unavailable)"
    return {"answer": answer, "source": source}
