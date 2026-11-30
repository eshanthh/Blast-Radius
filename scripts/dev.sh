#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ -f .env.gemini ]]; then
  set -a
  source .env.gemini
  set +a
fi
.venv/bin/python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --no-access-log &
backend=$!
(
  cd frontend
  exec node node_modules/vite/bin/vite.js --host 127.0.0.1 --strictPort
) &
frontend=$!
trap 'kill "$frontend" "$backend" 2>/dev/null || true' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
while kill -0 "$backend" 2>/dev/null && kill -0 "$frontend" 2>/dev/null; do
  sleep 0.5
done
if ! kill -0 "$backend" 2>/dev/null; then
  wait "$backend"
else
  wait "$frontend"
fi
