import logging
from collections import defaultdict, deque
from threading import Lock
from time import monotonic
from typing import Any, Literal

import httpx
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

from app.core.config import settings
from app.services.chatbot_service import rule_based
from app.services.gemini_service import generate_gemini_response

router = APIRouter(prefix="/api/chatbot", tags=["chatbot"])
logger = logging.getLogger("chaosbrain.chatbot")

_rate_lock = Lock()
_requests: dict[str, deque[float]] = defaultdict(deque)
_RATE_LIMIT = 20
_RATE_WINDOW_SECONDS = 60


class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=6000)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    context: dict[str, Any] | None = None
    history: list[ChatTurn] = Field(default_factory=list, max_length=12)


def _check_rate_limit(client_ip: str) -> None:
    now = monotonic()
    with _rate_lock:
        events = _requests[client_ip]
        while events and now - events[0] > _RATE_WINDOW_SECONDS:
            events.popleft()
        if len(events) >= _RATE_LIMIT:
            raise HTTPException(status_code=429, detail="Too many chatbot requests. Please wait a minute.")
        events.append(now)


@router.post("/ask")
def ask(req: ChatRequest, request: Request):
    client_ip = request.client.host if request.client else "unknown"
    _check_rate_limit(client_ip)

    fallback = rule_based(req.message, req.context)
    provider = settings.llm_provider.lower().strip()
    history = [turn.model_dump() for turn in req.history]

    if settings.gemini_api_key and provider in {"", "gemini", "google", "google-gemini"}:
        try:
            answer = generate_gemini_response(req.message, history, req.context)
            return {"answer": answer, "source": f"gemini:{settings.gemini_model}"}
        except Exception:
            # Keep provider details in server logs only; never expose them to clients.
            logger.exception("Gemini provider request failed")
            return {
                "answer": "Gemini is temporarily unavailable. " + fallback,
                "source": "rule-based-fallback (Gemini unavailable)",
            }

    if provider in {"openai-compatible", "openai"} and settings.llm_api_key and settings.llm_model:
        try:
            system = (
                "You are the ChaosBrain AI resilience assistant. Give concise, safe, actionable "
                "answers about SRE and Chaos Engineering. Never invent simulation results or "
                "production telemetry. Never claim patches were deployed or executed."
            )
            messages = [{"role": "system", "content": system}]
            messages.extend(history)
            messages.append({"role": "user", "content": req.message})
            response = httpx.post(
                f"{settings.llm_base_url.rstrip('/')}/chat/completions",
                headers={"Authorization": f"Bearer {settings.llm_api_key}", "Content-Type": "application/json"},
                json={"model": settings.llm_model, "messages": messages, "temperature": 0.2},
                timeout=settings.llm_timeout_sec,
            )
            response.raise_for_status()
            answer = response.json()["choices"][0]["message"]["content"].strip()
            if answer:
                return {"answer": answer, "source": f"llm:{settings.llm_model}"}
        except Exception:
            logger.exception("OpenAI-compatible provider request failed")

    return {"answer": fallback, "source": "rule-based-fallback"}
