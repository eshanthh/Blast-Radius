# Snorlax companion

The floating Snorlax opens a Gemini chat on every page. Drag the character or the panel's grip with a mouse or touch; focus either control and use arrow keys to move it with a keyboard. Escape minimizes the panel. Chat history survives navigation within the tab and clears on reload, a change of signed-in user, or **New chat**.

Answers use the server's current workbook summary, components, dependencies, R1–R6, coverage gaps, practice cases, relevant recorded telemetry, and the selected cached simulation. **Use analysis** can exclude the simulation. Stale or expired simulation references produce an actionable error. The assistant explains evidence and proposes next steps; it cannot change the workbook, run simulations, inspect private repository code, or observe production systems.

## Server configuration

Create a local `.env.gemini` file (already excluded by `.gitignore`) containing:

```sh
GEMINI_API_KEY=your_server_side_key
GEMINI_MODEL=gemini-2.5-flash
```

`bash scripts/dev.sh` loads this file before starting the backend. For a built preview, run `npm run build --prefix frontend`, then:

```sh
set -a
source .env.gemini
set +a
.venv/bin/python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8175
```

On the hosted Fly.io app, set `GEMINI_API_KEY` as a runtime secret and optionally set `GEMINI_MODEL`, then deploy the updated backend and built frontend through the existing deployment process. The Docker image does not include local environment files. Never use a `VITE_` prefix for this key. The key is only sent by the backend in Google's `x-goog-api-key` header, following the [Gemini API reference](https://ai.google.dev/api/generate-content).

## API and limits

`POST /api/chat` accepts `messages` (user/assistant turns), optional `simulation_id`, optional `component_id`, and `page`. It returns `answer`, `sources` (the context supplied, not independently verified citations), `dataset_version`, and `truncated`.

Messages and workbook context are sent to Gemini when a user sends a question. Neither messages nor credentials are written to request logs or browser storage. Responses are rendered as text, never HTML. Server errors omit upstream error bodies and credentials. Missing configuration, timeout, quota, and provider failures are shown with the question preserved for retry.

The public demo uses a per-process shared budget: 2 simultaneous requests, 20 starts per minute, and 300 starts per rolling 24 hours. This is an in-memory demo guard; it resets on process restart and is independent on each worker or instance. Use provider-side quotas for an account-wide spending cap. Input is bounded to 13 turns, 48,000 conversation characters, and 4,000 characters in the latest question. Context includes at most 120 components, 180 dependencies, 30 telemetry pairs, and 80 affected components; truncation is marked in the model context.

## Validation

Backend tests mock Gemini to verify grounding, version checks, secret isolation, error handling, and request budgets. Playwright tests cover pointer/keyboard/touch movement, viewport bounds, navigation persistence, error recovery, and active simulation context. A separate live check with the configured key returned the correct S006 result: 22 downstream components, including 1 High, 15 Degraded, and 6 Uncertain.
