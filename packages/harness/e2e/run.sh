#!/usr/bin/env bash
# Build the harness UI, serve it (desktop/src/server.mjs) in front of the pinned
# contenox-runtime binary, and
# capture review screenshots with Playwright. Screenshots land in
# e2e/screenshots/ (gitignored) and are never committed.
#
#   packages/harness/e2e/run.sh                 # capture / compare
#   packages/harness/e2e/run.sh --update-snapshots
set -euo pipefail

PYTHON=${PYTHON:-python3}

E2E_DIR=$(cd "$(dirname "$0")" && pwd)
HARNESS_DIR=$(cd "$E2E_DIR/.." && pwd)
ROOT=$(cd "$HARNESS_DIR/../.." && pwd)
PORT=${HARNESS_PORT:-32123}
BASE_URL="http://127.0.0.1:${PORT}"
RUNTIME_PORT=${HARNESS_RUNTIME_PORT:-32124}
RUNTIME_URL="http://127.0.0.1:${RUNTIME_PORT}"
case "$(uname -s)" in Linux) OS=linux;; Darwin) OS=darwin;; *) OS=windows;; esac
case "$(uname -m)" in x86_64|amd64) ARCH=amd64;; *) ARCH=arm64;; esac
LOCK="$ROOT/runtime.lock.json"
if [ "$OS" = "windows" ]; then LOCK=$(cygpath -m "$LOCK"); fi
VERSION=$(node -p "require('$LOCK').version")
if [ -n "${CONTENOX_RUNTIME_BIN:-}" ]; then
  # Visual review of the working tree: exercise the runtime built here, not the
  # pinned release the suite normally installs.
  BIN="$CONTENOX_RUNTIME_BIN"
else
  BIN="$ROOT/.runtime/$VERSION/contenox-runtime-$OS-$ARCH"
fi

if [ -z "${HARNESS_SKIP_BUILD:-}" ]; then
  echo "==> building @contenox/ui"
  [ -d "$ROOT/packages/ui/node_modules" ] || (cd "$ROOT/packages/ui" && npm ci --no-audit --no-fund >/dev/null)
  (cd "$ROOT/packages/ui" && npm run build >/dev/null)

  echo "==> building harness UI (writes packages/harness/dist)"
  [ -d "$HARNESS_DIR/node_modules" ] || (cd "$HARNESS_DIR" && npm ci --no-audit --no-fund >/dev/null)
  (cd "$HARNESS_DIR" && npm run build >/dev/null)
fi

echo "==> resolving contenox-runtime $VERSION"
if [ -z "${CONTENOX_RUNTIME_BIN:-}" ]; then
  [ -x "$BIN" ] || (cd "$ROOT" && make runtime-fetch)
fi
[ -x "$BIN" ] || { echo "missing runtime: $BIN" >&2; exit 1; }

echo "==> seeding a throwaway home with a scripted backend"
TMP_HOME=$(mktemp -d)
if [ "$OS" = "windows" ]; then
  # The runtime resolves its home through USERPROFILE on Windows; HOME alone
  # would leak the seeded config into the developer's real profile.
  USERPROFILE=$(cygpath -w "$TMP_HOME")
  export USERPROFILE
  # Playwright also creates projects through os.tmpdir(). Keep them in the
  # disposable home on the same volume as the runtime and its workspaces.
  export TEMP="$USERPROFILE" TMP="$USERPROFILE"
fi
WORK_DIR="$TMP_HOME/work"
mkdir -p "$WORK_DIR"
stop_pid() {
  [ -n "${1:-}" ] || return 0
  kill -f "$1" 2>/dev/null || kill "$1" 2>/dev/null || true
}
cleanup() {
  stop_pid "${SERVE_PID:-}"
  stop_pid "${UI_PID:-}"
  [ -n "${SERVE_PID:-}" ] && node "$E2E_DIR/proc.mjs" stop "$RUNTIME_PORT" "$PORT" 2>/dev/null || true
  sleep 1
  mkdir -p "$HARNESS_DIR/test-results"
  cat "$TMP_HOME/serve.log" "$TMP_HOME/serve-restarted.log" > "$HARNESS_DIR/test-results/runtime-serve.log" 2>/dev/null || true
  rm -rf "$TMP_HOME" 2>/dev/null || true
}
trap cleanup EXIT

# A configured model is what keeps the SPA out of its first-run setup wizard, so
# the capture shows the real surfaces instead of ten copies of the onboarding
# screen. The scripted-test backend replays a dialog: no model, GPU, key or
# network is involved, and the replies are deterministic, so the screenshots are
# stable across machines. The seeding conversation gives /chats and /chat real
# content to render.
DIALOG="$TMP_HOME/dialog.json"
cat > "$DIALOG" <<'JSON'
{
  "model": "scripted-ui",
  "turns": [
    { "text": "general" },
    { "text": "Welcome to Contenox. This reply is replayed from the screenshot suite's scripted backend, so every capture is deterministic." },
    { "text": "general" },
    { "text": "Chains, sessions and approvals are stored in SQLite; this session was seeded by the e2e screenshot harness." },
    { "text": "general" },
    { "text": "A third scripted turn, kept in reserve for the title and recovery calls a chain may make." }
  ]
}
JSON

(
  cd "$WORK_DIR"
  export HOME="$TMP_HOME"
  "$BIN" init >/dev/null
  # `init` registers the local llama/openvino backends for a modeld install;
  # this build ships no local inference, and the capture should show the state a
  # configured user actually has, not two rows the runtime reports as errors.
  "$BIN" backend remove llama >/dev/null 2>&1 || true
  "$BIN" backend remove openvino >/dev/null 2>&1 || true
  "$BIN" config set update-check false >/dev/null
  "$BIN" backend add scripted --type scripted-test --url "$DIALOG" >/dev/null
  "$BIN" config set default-provider scripted-test >/dev/null
  "$BIN" config set default-model scripted-ui >/dev/null
)

export CONTENOX_WRITING_E2E_WORKSPACE="$WORK_DIR"

# A workspace with a little content, so the workbench capture shows a real tree
# and a preview rather than an empty pane. These are the files `/api/files`
# serves for the session's cwd.
mkdir -p "$WORK_DIR/src"
cat > "$WORK_DIR/README.md" <<'MARKDOWN'
# Screenshot workspace

This file is served by the runtime's `/files` API and previewed by the
library's workbench. It exists so the screenshot suite has something to show.
MARKDOWN
cat > "$WORK_DIR/notes.txt" <<'TEXT'
Release checklist
- backends reachable
- scripted dialog seeded
- workbench preview open
TEXT
cat > "$WORK_DIR/src/main.ts" <<'TS'
export function greet(name: string): string {
  return `hello, ${name}`;
}
TS

# The SPA's session sidebar is fed by the ACP surface (session/list), not by the
# CLI's own store, so the capture seeds the conversation over ACP the way an
# editor would; a `contenox "<prompt>"` session would not appear there.
WORKSPACE_ID=$("$PYTHON" -c 'import json,sys; print(json.load(open(sys.argv[1]))["id"])' \
  "$WORK_DIR/.contenox/workspace.id" 2>/dev/null || true)
HOME="$TMP_HOME" "$PYTHON" "$E2E_DIR/seed_acp_session.py" "$BIN" "$WORK_DIR" "$WORKSPACE_ID" || {
  echo "warning: could not seed an ACP session; the chat surfaces will render empty" >&2
}

for u in "$BASE_URL" "$RUNTIME_URL"; do
  if curl -fsS --max-time 1 "$u/health" >/dev/null 2>&1; then
    echo "another process already answers at $u — refusing to capture against it" >&2
    exit 1
  fi
done

echo "==> starting runtime on ${RUNTIME_URL}"
cd "$WORK_DIR"
HOME="$TMP_HOME" APPDATA="$TMP_HOME/appdata" LOCALAPPDATA="$TMP_HOME/localappdata" PORT="$RUNTIME_PORT" "$BIN" serve >"$TMP_HOME/serve.log" 2>&1 &
SERVE_PID=$!
cd "$ROOT"

echo "==> starting UI server on ${BASE_URL}"
node "$E2E_DIR/serve-ui.mjs" "$HARNESS_DIR/dist" "$RUNTIME_URL" "$PORT" >"$TMP_HOME/ui.log" 2>&1 &
UI_PID=$!

wait_healthy() { # url pid log
  for _ in $(seq 1 60); do
    curl -fsS "$1/health" >/dev/null 2>&1 && return 0
    if ! kill -0 "$2" 2>/dev/null; then
      echo "process for $1 exited during startup:" >&2
      tail -20 "$3" >&2
      exit 1
    fi
    sleep 0.5
  done
  echo "$1 did not become healthy:" >&2
  tail -20 "$3" >&2
  exit 1
}
wait_healthy "$RUNTIME_URL" "$SERVE_PID" "$TMP_HOME/serve.log"
wait_healthy "$BASE_URL" "$UI_PID" "$TMP_HOME/ui.log"

native() { if [ "$OS" = "windows" ]; then cygpath -w "$1"; else echo "$1"; fi; }
mkdir -p "$TMP_HOME/appdata" "$TMP_HOME/localappdata"

echo "==> running Playwright"
HARNESS_BASE_URL="$BASE_URL" HARNESS_RUNTIME_URL="$RUNTIME_URL" HARNESS_RUNTIME_PORT="$RUNTIME_PORT" HARNESS_UI_PORT="$PORT" HARNESS_RUNTIME_BIN="$(native "$BIN")" HARNESS_HOME="$(native "$TMP_HOME")" HARNESS_WORK="$(native "$WORK_DIR")" HARNESS_DIALOG="$(native "$DIALOG")" HARNESS_UI_DIR="$(native "$HARNESS_DIR/dist")" HARNESS_UI_SERVER="$(native "$E2E_DIR/serve-ui.mjs")" HARNESS_ECHO_SERVER="$(native "$ROOT/../runtime/apitests/fixtures/mcp_echo_server.py")" HARNESS_PYTHON="$PYTHON" npx --prefix "$HARNESS_DIR" playwright test \
  --config "$E2E_DIR/playwright.config.ts" "$@"

echo "==> screenshots in $E2E_DIR/screenshots"
