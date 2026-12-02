import json
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.scheduling import ScheduledWebsiteTest
from app.models.website_test import WebsiteTestRun
from app.services.url_safety import validate_public_http_url, UnsafeTargetError
from app.services.website_test_engine import WebsiteResilienceTester

router = APIRouter(prefix="/api/schedules", tags=["schedules"])
tester = WebsiteResilienceTester()


class ScheduleCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    url: str
    test_mode: str = "safe_external"
    interval_minutes: int = Field(default=60, ge=5, le=10080)
    enabled: bool = True


def _safe_url(raw: str) -> str:
    try:
        return validate_public_http_url(raw)
    except UnsafeTargetError as exc:
        raise HTTPException(400, str(exc))


def _out(item: ScheduledWebsiteTest) -> dict:
    return {
        "id": item.id,
        "name": item.name,
        "url": item.url,
        "test_mode": item.test_mode,
        "interval_minutes": item.interval_minutes,
        "enabled": item.enabled,
        "last_run_at": item.last_run_at.isoformat() if item.last_run_at else None,
        "next_run_at": item.next_run_at.isoformat() if item.next_run_at else None,
        "last_result": json.loads(item.last_result_json or "{}"),
    }


@router.get("")
def list_schedules(db: Session = Depends(get_db)):
    items = db.query(ScheduledWebsiteTest).order_by(ScheduledWebsiteTest.id.desc()).all()
    return [_out(item) for item in items]


@router.post("")
def create_schedule(payload: ScheduleCreate, db: Session = Depends(get_db)):
    url = _safe_url(payload.url)
    item = ScheduledWebsiteTest(
        name=payload.name.strip(),
        url=url,
        test_mode=payload.test_mode,
        interval_minutes=payload.interval_minutes,
        enabled=payload.enabled,
        next_run_at=datetime.utcnow() + timedelta(minutes=payload.interval_minutes),
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return _out(item)


@router.delete("/{schedule_id}")
def delete_schedule(schedule_id: int, db: Session = Depends(get_db)):
    item = db.query(ScheduledWebsiteTest).filter(ScheduledWebsiteTest.id == schedule_id).first()
    if not item:
        raise HTTPException(404, "Schedule not found")
    db.delete(item)
    db.commit()
    return {"deleted": True}


@router.post("/{schedule_id}/run")
def run_schedule(schedule_id: int, db: Session = Depends(get_db)):
    item = db.query(ScheduledWebsiteTest).filter(ScheduledWebsiteTest.id == schedule_id).first()
    if not item:
        raise HTTPException(404, "Schedule not found")
    result = tester.run(url=item.url, mode=item.test_mode)
    run = WebsiteTestRun(
        url=item.url,
        test_mode=item.test_mode,
        status="completed",
        overall_score=result.get("overall_score", 0),
        classification=result.get("classification", "Unknown"),
        result_json=json.dumps(result),
    )
    now = datetime.utcnow()
    item.last_run_at = now
    item.next_run_at = now + timedelta(minutes=item.interval_minutes)
    item.last_result_json = json.dumps({
        "overall_score": result.get("overall_score"),
        "classification": result.get("classification"),
        "completed_at": now.isoformat(),
    })
    db.add(run)
    db.commit()
    db.refresh(item)
    return _out(item)
