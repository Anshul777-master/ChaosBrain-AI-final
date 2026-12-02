from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
import json
from app.db.session import get_db
from app.models.simulation import SimulationRun
from datetime import datetime
import random
import httpx
from app.core.config import settings

router = APIRouter(prefix="/api/monitoring", tags=["monitoring"])
SETTINGS = {
    "interval_sec": 30,
    "enabled": True,
    "prometheus_url": settings.prometheus_url,
    "otel_endpoint": settings.otel_endpoint,
    "integration_mode": "external" if settings.prometheus_url or settings.otel_endpoint else "simulated",
}


@router.get("/status")
def status():
    if SETTINGS["integration_mode"] == "external" and SETTINGS["prometheus_url"]:
        try:
            response = httpx.get(SETTINGS["prometheus_url"], timeout=5)
            response.raise_for_status()
            return {
                "timestamp": datetime.utcnow().isoformat(),
                "enabled": SETTINGS["enabled"],
                "interval_sec": SETTINGS["interval_sec"],
                "system_health": "Healthy",
                "active_failures": 0,
                "recovery_progress_pct": 100,
                "source": "prometheus",
                "integration_status": "connected",
            }
        except Exception:
            return {
                "timestamp": datetime.utcnow().isoformat(),
                "enabled": SETTINGS["enabled"],
                "interval_sec": SETTINGS["interval_sec"],
                "system_health": "Unavailable",
                "active_failures": None,
                "recovery_progress_pct": None,
                "source": "prometheus",
                "integration_status": "unavailable",
            }
    return {
        "timestamp": datetime.utcnow().isoformat(),
        "enabled": SETTINGS["enabled"],
        "interval_sec": SETTINGS["interval_sec"],
        "system_health": random.choice(["Healthy","Degraded","Healthy","Healthy"]),
        "active_failures": random.randint(0,2),
        "recovery_progress_pct": random.randint(60,100),
        "source": "simulation",
        "integration_status": "simulated",
    }


@router.get("/settings")
def get_settings():
    return SETTINGS


@router.put("/settings")
def put_settings(payload: dict):
    SETTINGS["interval_sec"] = int(payload.get("interval_sec", SETTINGS["interval_sec"]))
    SETTINGS["enabled"] = bool(payload.get("enabled", SETTINGS["enabled"]))
    SETTINGS["prometheus_url"] = str(payload.get("prometheus_url", SETTINGS["prometheus_url"])).strip()
    SETTINGS["otel_endpoint"] = str(payload.get("otel_endpoint", SETTINGS["otel_endpoint"])).strip()
    SETTINGS["integration_mode"] = str(payload.get("integration_mode", "external" if SETTINGS["prometheus_url"] or SETTINGS["otel_endpoint"] else "simulated"))
    return SETTINGS


@router.get("/reliability")
def reliability_summary(slo_target: float = Query(default=99.9, ge=0, le=100), db: Session = Depends(get_db)):
    """Simulation-derived reliability summary; not production telemetry."""
    runs = db.query(SimulationRun).order_by(SimulationRun.id.desc()).limit(50).all()
    values = []
    for run in runs:
        try:
            payload = json.loads(run.result_json or "{}")
            value = payload.get("impact", {}).get("availability_pct")
            if isinstance(value, (int, float)):
                values.append(float(value))
        except (TypeError, ValueError):
            continue
    observed = round(sum(values) / len(values), 2) if values else None
    # Error budget is expressed as percentage points of the configured SLO.
    remaining = round(max(0.0, min(100.0, (observed - slo_target) / max(0.0001, 100.0 - slo_target) * 100)), 2) if observed is not None else None
    return {
        "source": "historical_chaos_simulations",
        "is_production_telemetry": False,
        "slo_target_pct": slo_target,
        "observed_availability_pct": observed,
        "error_budget_remaining_pct": remaining,
        "sample_count": len(values),
        "window": "last 50 saved chaos simulations",
    }
