from app.db.session import Base, engine, SessionLocal
from sqlalchemy import inspect, text
from app import models  # noqa: F401 - ensure models registered
from app.models.infrastructure import Infrastructure, GraphNode, GraphEdge
import json, os

DATA_PATH = os.path.join(os.path.dirname(__file__), "..", "data", "sample_infrastructure.json")


def init_db():
    Base.metadata.create_all(bind=engine)
    inspector = inspect(engine)
    if "remediation_records" in inspector.get_table_names():
        columns = {c["name"] for c in inspector.get_columns("remediation_records")}
        with engine.begin() as conn:
            if "approved_by" not in columns:
                conn.execute(text("ALTER TABLE remediation_records ADD COLUMN approved_by VARCHAR DEFAULT ''"))
            if "approved_at" not in columns:
                conn.execute(text("ALTER TABLE remediation_records ADD COLUMN approved_at DATETIME"))
            if "review_notes" not in columns:
                conn.execute(text("ALTER TABLE remediation_records ADD COLUMN review_notes TEXT DEFAULT ''"))


def seed_if_empty():
    db: SessionLocal = SessionLocal()
    try:
        if db.query(Infrastructure).count() > 0:
            return
        with open(DATA_PATH, "r", encoding="utf-8") as f:
            sample = json.load(f)
        infra = Infrastructure(name=sample["name"], description=sample.get("description",""))
        db.add(infra)
        db.commit()
        db.refresh(infra)
        for n in sample["nodes"]:
            db.add(GraphNode(
                infrastructure_id=infra.id, node_key=n["node_key"], name=n["name"], type=n["type"],
                status=n.get("status","healthy"), criticality=n.get("criticality",1),
                x=n.get("x",0), y=n.get("y",0), metadata_json=json.dumps(n.get("metadata",{}))
            ))
        for e in sample["edges"]:
            db.add(GraphEdge(
                infrastructure_id=infra.id, edge_key=e["edge_key"],                 source_key=e["source_key"],
                target_key=e["target_key"], dependency_type=e.get("dependency_type","sync"), critical=e.get("critical",True)
            ))
        db.commit()
    finally:
        db.close()
