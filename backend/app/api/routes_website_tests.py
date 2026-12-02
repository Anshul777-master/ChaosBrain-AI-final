import json, logging, time
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session
from app.db.session import get_db
from app.models.website_test import WebsiteTestRun
from app.schemas.website_test import WebsiteTestRequest
from app.services.website_test_engine import WebsiteResilienceTester
from app.services.url_safety import validate_public_http_url, UnsafeTargetError

logger = logging.getLogger("chaosbrain.website_tests")
router = APIRouter(prefix="/api/website-tests", tags=["website-tests"])
tester = WebsiteResilienceTester()


def _to_result(r: WebsiteTestRun) -> dict:
    data = json.loads(r.result_json or "{}")
    data.update({
        "id": r.id,
        "url": r.url,
        "test_mode": r.test_mode,
        "created_at": r.created_at.isoformat(),
        "overall_score": r.overall_score,
        "classification": r.classification,
    })
    return data


def _validate_url(raw: str) -> str:
    try:
        return validate_public_http_url(raw)
    except UnsafeTargetError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/run")
def run_test(req: WebsiteTestRequest, request: Request, db: Session = Depends(get_db)):
    t0 = time.time()
    origin = request.headers.get("origin")
    logger.info("website_test start origin=%s url=%s mode=%s", origin, req.url, req.mode)
    url = _validate_url(req.url)
    if req.include_api_endpoint:
        _validate_url(req.include_api_endpoint)
    try:
        result = tester.run(url=url, mode=req.mode, include_api_endpoint=req.include_api_endpoint)
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("website_test failed url=%s", url)
        raise HTTPException(status_code=500, detail=f"Resilience test failed: {str(e)}")

    run = WebsiteTestRun(
        url=url, test_mode=req.mode, status="completed",
        overall_score=result.get("overall_score", 0.0), classification=result.get("classification", "Unknown"),
        result_json=json.dumps(result),
    )
    db.add(run); db.commit(); db.refresh(run)
    out = _to_result(run)
    if not isinstance(out.get("tests"), list) or "overall_score" not in out:
        raise HTTPException(status_code=500, detail="Backend returned invalid test result structure.")
    logger.info("website_test done url=%s score=%s duration_ms=%s", url, out.get("overall_score"), int((time.time()-t0)*1000))
    return out


@router.get("")
def list_tests(db: Session = Depends(get_db)):
    runs = db.query(WebsiteTestRun).order_by(WebsiteTestRun.id.desc()).limit(50).all()
    return [{
        "id": r.id, "url": r.url, "test_mode": r.test_mode, "overall_score": r.overall_score,
        "classification": r.classification, "created_at": r.created_at.isoformat(),
    } for r in runs]


@router.get("/{run_id}")
def get_test(run_id: int, db: Session = Depends(get_db)):
    r = db.query(WebsiteTestRun).filter(WebsiteTestRun.id == run_id).first()
    if not r: raise HTTPException(404, "Test run not found")
    return _to_result(r)


@router.get("/{run_id}/report")
def get_report(run_id: int, db: Session = Depends(get_db)):
    r = db.query(WebsiteTestRun).filter(WebsiteTestRun.id == run_id).first()
    if not r: raise HTTPException(404, "Test run not found")
    data = _to_result(r)
    return {"report": data, "format": "json"}
