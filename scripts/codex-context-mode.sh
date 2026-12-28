#!/usr/bin/env bash
set -euo pipefail
repo="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
tool_home="$repo/.local/context-mode"
server="$tool_home/node_modules/context-mode/cli.mjs"
version=2.2.25

if [[ "${1:-}" == --install ]]; then
  mkdir -p "$tool_home"
  npm --cache "$tool_home/npm-cache" install --prefix "$tool_home" --ignore-scripts --no-audit --no-fund --save-exact "context-mode@$version"
  node "$server" --version
  exit
fi

if [[ ! -r "$server" ]]; then
  printf 'Context Mode is not installed. Run %s --install first.\n' "$0" >&2
  exit 1
fi

cd "$repo"
mkdir -p "$tool_home/data"
quote() { node -p 'JSON.stringify(process.argv[1])' "$1"; }
exec codex \
  -c 'mcp_servers.swabhimaan_context.command="node"' \
  -c "mcp_servers.swabhimaan_context.args=[$(quote "$server"), \"server\", \"--agent\", \"codex\"]" \
  -c "mcp_servers.swabhimaan_context.cwd=$(quote "$repo")" \
  -c "mcp_servers.swabhimaan_context.env.CONTEXT_MODE_DATA_DIR=$(quote "$tool_home/data")" \
  -c 'mcp_servers.swabhimaan_context.enabled_tools=["ctx_search"]' \
  "$@"
