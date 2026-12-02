# ChaosBrain AI API

Base URL: `http://localhost:8000`

## Health
- `GET /api/health`

## Graphs
- `GET /api/graphs`
- `POST /api/graphs`
- `GET /api/graphs/{id}`
- `PUT /api/graphs/{id}`
- `DELETE /api/graphs/{id}`
- `GET /api/graphs/{id}/export`
- `POST /api/graphs/import`

## Chaos
- `GET /api/chaos/experiments/predefined`
- `POST /api/chaos/simulate`
  - body: `{ "infrastructure_id": 1, "experiment": {"experiment_type":"database_failure","target_node_key":"database","severity":4} }`

## Remediation
- `POST /api/remediation/generate` `{ "run_id": 1, "language": "python" }`
- `POST /api/remediation/{id}/validate`
- `POST /api/remediation/{id}/approve`
- `GET /api/remediation/run/{run_id}`

## History
- `GET /api/history/runs`
- `GET /api/history/runs/{id}`

## Monitoring
- `GET /api/monitoring/status` – simulated status snapshot for the MVP.
- `GET /api/monitoring/settings`
- `PUT /api/monitoring/settings`
- `GET /api/monitoring/reliability?slo_target=99.9` – average availability estimate from up to 50 saved chaos simulations. This is not production telemetry.

## LLM remediation configuration
Copy `backend/.env.example` to `backend/.env` and configure `LLM_PROVIDER`, `LLM_API_KEY`, `LLM_MODEL`, and optionally `LLM_BASE_URL` / `LLM_TIMEOUT_SEC`. The adapter expects an OpenAI-compatible Chat Completions endpoint. If the provider is unavailable or returns invalid output, rule-based remediation is used.
