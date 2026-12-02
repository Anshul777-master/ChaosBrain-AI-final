# Architecture

## Components
- **Frontend (React+TS+Vite)**: Dashboard, React Flow graph editor, chaos controls, resilience charts, remediation review.
- **FastAPI Backend**: REST API, orchestration, persistence.
- **Graph Engine (NetworkX)**: dependency graph, propagation traversal (BFS), SPOF heuristic.
- **Chaos Engine**: controlled failure models, severity-based status degradation, impact estimation.
- **Resilience Engine**: weighted score (0-100), classification, recommendations.
- **Remediation Engine**: optional OpenAI-compatible LLM adapter with deterministic rule-based fallback; generated patches remain review-only.
- **Patch Validation**: size limit, unsafe-pattern screening, Python AST parsing or lightweight brace checks; no host execution.
- **SQLite/SQLAlchemy**: infrastructures, runs, remediations.

## Flow
Frontend -> FastAPI -> Graph/Chaos/Resilience/Remediation/Validation -> SQLite -> API response -> Dashboard.

## Safety
- Simulated failures only; no real infrastructure operations.
- Website test URLs are validated against private/reserved IP ranges and redirects are not followed. Production should additionally apply network-level egress controls.
- `/api/monitoring/reliability` reports simulation-derived estimates, not production SLI telemetry.
- Patches are review-only; explicit user approval required in UI.
- Validation rejects unsafe patterns and never executes patches on host.
