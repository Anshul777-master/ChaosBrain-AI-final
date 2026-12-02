# ChaosBrain AI – V2 upgrade notes

## Implemented in this package

### Chaos simulation and graph analysis
- Propagation now accounts for dependency type: asynchronous/event/queue/message links reduce effective severity by one level.
- Non-critical dependency links also reduce effective severity by one level.
- Propagation events expose input/effective severity, dependency type and edge criticality for explainability.
- Simulation impact includes blast-radius percentage and count of affected high-criticality components.
- Graph traversal now carries dependency type as structured data.

### AI remediation
- Added an optional OpenAI-compatible Chat Completions adapter.
- Provider configuration: `LLM_PROVIDER`, `LLM_API_KEY`, `LLM_MODEL`, `LLM_BASE_URL`, `LLM_TIMEOUT_SEC`.
- LLM output is schema-checked, limited to 12,000 patch characters and statically validated.
- If configuration is absent or the provider fails, the existing deterministic rule-based generator is used.
- Approval is blocked unless the latest static validation status is `passed`.
- Patches remain review-only; nothing is executed or deployed.

### Website-test safety
- Added public-target URL validation and blocks localhost, private, loopback, link-local and reserved IP ranges.
- URLs with embedded credentials are rejected.
- Redirect following is disabled to prevent a public endpoint redirecting the tester to a private target.
- Optional API probe URLs are validated too.
- Production should additionally use network-level outbound firewall/egress restrictions to mitigate DNS rebinding and other infrastructure-level risks.

### Reliability dashboard
- Added `GET /api/monitoring/reliability?slo_target=99.9`.
- The endpoint calculates an average availability estimate from up to 50 saved chaos simulations and reports sample count and a simulation-derived error-budget estimate.
- Added the simulation SLO summary card to the dashboard.
- This is not production SLI telemetry and must not be presented as measured uptime.

### Frontend and quality
- Infrastructure graph edges preserve their dependency type and criticality when nodes are moved or edges are edited.
- New edges default to synchronous and critical; existing edge metadata is retained.
- Sidebar navigation becomes horizontally scrollable on smaller screens.
- Removed the UTF-8 BOM from `pytest.ini` and Python sources where present.
- Added tests for URL safety and asynchronous failure dampening.

## Verification

Backend verification performed with:

```bash
python -m compileall -q app
python -m pytest -q
```

Result: **14 tests passed**.

The frontend dependency installation did not complete in the available build environment, so a production TypeScript/Vite build could not be verified here. Run `npm ci` and `npm run build` from `frontend/` on your machine before deployment.

## Not included / requires external infrastructure

- Prometheus, Grafana and OpenTelemetry are documented future integrations, not connected services in this ZIP.
- Real-time production metrics are not collected.
- Authentication/RBAC and PostgreSQL migration are not included in this upgrade.
- LLM remediation requires your own provider credentials and network access.
