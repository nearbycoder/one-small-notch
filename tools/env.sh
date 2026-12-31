# Private compiler caches. Blood refuses a cache inside a checkout, and two
# games sharing one cache have produced wrong builds before.
BLOOD="${BLOOD:-$HOME/.blood/toolchains/v0.0.28/blood}"
if [[ ! -x "$BLOOD" ]]; then BLOOD=$(command -v blood); fi
NOTCH_CACHE="${NOTCH_CACHE:-${XDG_CACHE_HOME:-$HOME/.cache}/one-small-notch}"
mkdir -p "$NOTCH_CACHE/tmp"
export XDG_CACHE_HOME="$NOTCH_CACHE/cache" BLOOD_DB="$NOTCH_CACHE/db" TMPDIR="$NOTCH_CACHE/tmp"
