#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
source tools/env.sh
"$BLOOD" --version | grep -F "blood 0.0.28 "
if [[ "${1:-}" == check ]]; then "$BLOOD" test; "$BLOOD" check; "$BLOOD" lint; fi
"$BLOOD" build sim --emit cdylib --target wasm32-unknown-unknown --release -o "$NOTCH_CACHE/game.wasm"
node tools/bindings.mjs "$NOTCH_CACHE/game.wasm"
install -m 644 "$NOTCH_CACHE/game.wasm" docs/play/game.wasm
