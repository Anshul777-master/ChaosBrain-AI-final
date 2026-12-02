from datetime import datetime
from sqlalchemy import Column, Integer, String, Text, DateTime, Boolean
from app.db.session import Base


class ScheduledWebsiteTest(Base):
    __tablename__ = "scheduled_website_tests"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    url = Column(String, nullable=False)
    test_mode = Column(String, default="safe_external")
    interval_minutes = Column(Integer, default=60)
    enabled = Column(Boolean, default=True)
    last_run_at = Column(DateTime, nullable=True)
    next_run_at = Column(DateTime, nullable=True)
    last_result_json = Column(Text, default="{}")
    created_at = Column(DateTime, default=datetime.utcnow)
