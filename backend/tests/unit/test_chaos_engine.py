from app.services.chaos_engine import ChaosSimulationEngine

NODES=[
 {"node_key":"frontend","name":"Frontend","type":"frontend","criticality":2,"metadata":{}},
 {"node_key":"backend","name":"Backend","type":"backend","criticality":4,"metadata":{}},
 {"node_key":"database","name":"DB","type":"database","criticality":5,"metadata":{}},
]
EDGES=[
 {"edge_key":"e1","source_key":"frontend","target_key":"backend","dependency_type":"sync","critical":True},
 {"edge_key":"e2","source_key":"backend","target_key":"database","dependency_type":"sync","critical":True},
]

def test_db_failure_propagates():
    sim=ChaosSimulationEngine().simulate(NODES,EDGES,{"experiment_type":"database_failure","target_node_key":"database","severity":4})
    assert sim["node_statuses"]["database"]=="failed"
    assert sim["node_statuses"]["backend"] in ("warning","failed")
    assert sim["node_statuses"]["frontend"] in ("warning","failed")
    assert sim["impact"]["affected_count"]>=2
    assert all(step["resulting_status"] == sim["node_statuses"][step["to_node"]] for step in sim["propagation_path"])


def test_async_dependency_dampens_failure_propagation():
    edges = [
        {"edge_key":"e1", "source_key":"frontend", "target_key":"backend", "dependency_type":"async", "critical":True},
        {"edge_key":"e2", "source_key":"backend", "target_key":"database", "dependency_type":"sync", "critical":True},
    ]
    sim = ChaosSimulationEngine().simulate(NODES, edges, {"experiment_type":"database_failure", "target_node_key":"database", "severity":4})
    events = [e for e in sim["events"] if e["type"] == "propagation"]
    frontend_event = next(e for e in events if e["to"] == "frontend")
    assert frontend_event["effective_severity"] == 3
    assert frontend_event["status"] == "warning"
    assert sim["impact"]["blast_radius_pct"] > 0
