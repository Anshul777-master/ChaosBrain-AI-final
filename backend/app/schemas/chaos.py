from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional


class ChaosExperiment(BaseModel):
    experiment_type: str
    target_node_key: str
    severity: int = Field(default=3, ge=1, le=5)
    params: Dict[str, Any] = Field(default_factory=dict)
    blast_radius_pct: int = Field(default=25, ge=1, le=100)
    approval_required: bool = False
    rollback_plan: str = ""


class SimulationRequest(BaseModel):
    infrastructure_id: int
    experiment: ChaosExperiment


class PropagationStep(BaseModel):
    order: int
    from_node: str
    to_node: str
    reason: str
    resulting_status: str


class SimulationImpact(BaseModel):
    availability_pct: float
    affected_count: int
    estimated_recovery_sec: int
    total_nodes: int
    failed_count: Optional[int] = None
    warning_count: Optional[int] = None
    healthy_count: Optional[int] = None
    blast_radius_pct: Optional[float] = None
    critical_affected_count: Optional[int] = None


class SimulationResult(BaseModel):
    run_id: int
    infrastructure_id: int
    experiment: ChaosExperiment
    initial_failure: str
    node_statuses: Dict[str, str]
    affected_nodes: List[str]
    propagation_path: List[PropagationStep]
    impact: SimulationImpact
    resilience: Dict[str, Any]
    recommendations: List[str]
    events: List[Dict[str, Any]]
