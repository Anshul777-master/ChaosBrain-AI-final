# ChaosBrain AI

Graph-driven continuous resilience simulator and auto-remediation patch generator.

## Project Structure

```text
frontend/                 # React + Vite + TypeScript UI
backend/                  # Python FastAPI backend
  app/api/                # API routes, including chatbot
  app/services/            # Simulation, remediation, and Gemini services
  app/core/config.py       # Environment configuration
docs/
```

## Tech Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, React Flow, Recharts
- **Backend:** Python, FastAPI, SQLAlchemy, SQLite, Pydantic
- **AI assistant:** Google Gen AI Python SDK (Gemini), with rule-based fallback
- **Simulation/Graph:** NetworkX and custom chaos/resilience engines
- **Testing:** Pytest

## Setup & Run Locally (Windows / PowerShell)

Open two terminals.

### 1. Backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

Open `backend/.env` and set your Gemini credentials:

```env
GEMINI_API_KEY=your_actual_gemini_api_key
GEMINI_MODEL=gemini-3.8-flash
LLM_PROVIDER=gemini
```

Never commit `backend/.env` or place the Gemini key in a `VITE_*` frontend variable.

Start the API:

```powershell
uvicorn app.main:app --reload --port 8000
```

Backend: http://localhost:8000  
API docs: http://localhost:8000/docs

If no Gemini key is configured, the chatbot uses its existing rule-based fallback.

### 2. Frontend

```powershell
cd frontend
npm install
npm run dev
```

Frontend: http://localhost:5173

The frontend uses `VITE_API_URL` for the backend URL. If the backend API key middleware is enabled, configure `VITE_API_KEY` in the frontend environment for the existing API authentication mechanism. Do not use that variable for Gemini credentials.

## Render Deployment

For the backend Web Service:
- Root Directory: `backend`
- Build Command: `pip install -r requirements.txt`
- Start Command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- Add environment variables in Render's Environment settings:
  - `GEMINI_API_KEY` = your Gemini API key
  - `GEMINI_MODEL` = `gemini-3.8-flash`
  - `LLM_PROVIDER` = `gemini`
  - `CORS_ORIGINS` = your deployed frontend origin

For the frontend Static Site:
- Root Directory: `frontend`
- Build Command: `npm install && npm run build`
- Publish Directory: `dist`
- Set `VITE_API_URL` to the deployed backend URL.

Keep the Gemini API key only in the backend service's environment settings. Never add it to GitHub, frontend variables, or client-side code. Redeploy the backend after changing environment variables.

## Chatbot Behavior

The existing chatbot endpoint is `POST /api/chatbot/ask`. It accepts a message, optional prior conversation turns, and optional website-test context. Gemini requests run on the backend and use a project-specific system instruction. A basic per-IP limit of 20 requests per minute is applied. If Gemini is not configured or is unavailable, the existing rule-based assistant remains available.

The chatbot only treats supplied website-test context as factual data. It does not have automatic access to live infrastructure telemetry. Saved simulation results and production telemetry must not be confused.

## Running Tests

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
pytest -q
```

## Safety Notes

- Chaos experiments are simulated on the infrastructure graph model; no real infrastructure is modified.
- Generated patches are review-only and never auto-executed.
- Static patch validation is not a security audit.
- The reliability summary uses saved chaos-simulation estimates, not production telemetry.
- Review and test suggested changes in a controlled environment before applying them.
