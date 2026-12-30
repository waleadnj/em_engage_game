#!/usr/bin/env bash
# Starts College Quest in a GitHub codespace. Safe to run again.
set -euo pipefail
cd "$(dirname "$0")/.."

if [ -z "${CODESPACE_NAME:-}" ]; then
  echo "This script is for GitHub Codespaces. On your own computer, run: docker compose up --build"
  exit 1
fi
export APP_URL="https://${CODESPACE_NAME}-3000.${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN:-app.github.dev}"

echo "Starting College Quest. The first time takes a few minutes."
for _ in $(seq 60); do docker info >/dev/null 2>&1 && break; sleep 1; done
docker compose up --build --detach

for _ in $(seq 60); do
  if curl -sf http://localhost:3000/api/health >/dev/null; then
    printf '\nCollege Quest is ready. Open this link:\n\n  %s\n\n' "$APP_URL"
    exit 0
  fi
  sleep 1
done
echo "College Quest did not start. Recent messages:"
docker compose logs --tail 40 app
exit 1
