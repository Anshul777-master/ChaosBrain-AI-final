import json, os
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.db.session import get_db
from app.models.infrastructure import Infrastructure
from app.models.simulation import SimulationRun
from app.schemas.chaos import SimulationRequest, SimulationResult
from app.services.chaos_engine import ChaosSimulationEngine
from app.services.resilience_engine import ResilienceAnalysisEngine

router = APIRouter(prefix="/api/chaos", tags=["chaos"])
DATA_PATH = os.path.join(os.path.dirname(__file__), "..", "data", "predefined_experiments.json")


@router.get("/experiments/predefined")
def predefined_experiments():
    with open(DATA_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


@router.post("/simulate", response_model=SimulationResult)
def simulate(req: SimulationRequest, db: Session = Depends(get_db)):
    experiment = req.experiment
    if experiment.approval_required and not bool(experiment.params.get("simulation_approved")):
        raise HTTPException(409, "This experiment requires approval before it can be run.")
    infra = db.query(Infrastructure).filter(Infrastructure.id==req.infrastructure_id).first()
    if not infra:
        raise HTTPException(404, "Infrastructure not found")
    nodes = [{"node_key":n.node_key,"name":n.name,"type":n.type,"status":n.status,"criticality":n.criticality,"metadata":json.loads(n.metadata_json or "{}")} for n in infra.nodes]
    edges = [{"edge_key":e.edge_key,"source_key":e.source_key,"target_key":e.target_key,"dependency_type":e.dependency_type,"critical":bool(e.critical)} for e in infra.edges]
    try:
        sim = ChaosSimulationEngine().simulate(nodes, edges, req.experiment.model_dump())
    except ValueError as e:
        raise HTTPException(400, str(e))
    analysis = ResilienceAnalysisEngine().analyze(nodes, edges, sim)
    sim["resilience"] = analysis
    sim["recommendations"] = analysis["recommendations"]

    run = SimulationRun(
        infrastructure_id=req.infrastructure_id,
        experiment_type=req.experiment.experiment_type,
        target_node_key=req.experiment.target_node_key,
        severity=req.experiment.severity,
        status="completed",
        resilience_score=analysis["score"],
        classification=analysis["classification"],
        result_json=json.dumps({**sim, "experiment": req.experiment.model_dump()}),
    )
    db.add(run); db.commit(); db.refresh(run)

    return SimulationResult(
        run_id=run.id,
        infrastructure_id=req.infrastructure_id,
        experiment=req.experiment,
        initial_failure=sim["initial_failure"],
        node_statuses=sim["node_statuses"],
        affected_nodes=sim["affected_nodes"],
        propagation_path=sim["propagation_path"],
        impact=sim["impact"],
        resilience=sim["resilience"],
        recommendations=sim["recommendations"],
        events=sim["events"],
    )
