#!/usr/bin/env bash
# Renders the systemd user units for this checkout and enables them.
# usage: scripts/install-systemd.sh [--dry-run]
# Reads nothing from the environment file, it only points the units at it.
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="${EARMARK_ENV_FILE:-$HOME/.config/earmark/.env}"
NODE="${EARMARK_NODE:-$(command -v node)}"
UNIT_DIR="${EARMARK_UNIT_DIR:-$HOME/.config/systemd/user}"
DRY_RUN=0
[[ "${1:-}" == "--dry-run" ]] && DRY_RUN=1

[[ -x "$NODE" ]] || { echo "node not found, set EARMARK_NODE" >&2; exit 1; }
[[ -f "$PROJECT_DIR/dist/main.js" ]] || { echo "run npm run build first" >&2; exit 1; }
[[ -f "$ENV_FILE" ]] || { echo "missing $ENV_FILE, copy .env.example there and fill it in" >&2; exit 1; }
[[ "$(stat -c %a "$ENV_FILE")" == "600" ]] || { echo "$ENV_FILE must have mode 600" >&2; exit 1; }

render() {
  sed -e "s#@PROJECT_DIR@#$PROJECT_DIR#g" -e "s#@ENV_FILE@#$ENV_FILE#g" -e "s#@NODE@#$NODE#g" "$1"
}

mkdir -p "$UNIT_DIR"
render "$PROJECT_DIR/systemd/earmark-server.service.in" > "$UNIT_DIR/earmark-server.service"
render "$PROJECT_DIR/systemd/earmark-pass.service.in" > "$UNIT_DIR/earmark-pass.service"
cp "$PROJECT_DIR/systemd/earmark-pass.timer" "$UNIT_DIR/earmark-pass.timer"

if [[ $DRY_RUN -eq 1 ]]; then
  echo "units written to $UNIT_DIR, nothing enabled"
  exit 0
fi

systemctl --user daemon-reload
systemctl --user enable --now earmark-server.service earmark-pass.timer
if [[ "$(loginctl show-user "$USER" -p Linger --value)" != "yes" ]]; then
  echo "linger is off, run: loginctl enable-linger $USER (needed so the units start without a login)" >&2
fi
echo "enabled earmark-server.service and earmark-pass.timer"
