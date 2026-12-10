#!/usr/bin/env bash
# One coordinated browser queue for a candidate (owner 2026-12-10 "QA efficiency"): ONE bounded lock acquisition, every job with its own timeout,
# existing tools only. Usage: tools/qa/candidate-queue.sh <clean built worktree> <label>   Output: /home/bio-dev/bio-release/v5.1/queue/<label>/
set -u; WT=$(cd "$1" && pwd); L=$2; O=/home/bio-dev/bio-release/v5.1/queue/$L; mkdir -p "$O"; T=$(cd "$(dirname "$0")/../.." && pwd)
run(){ local n=$1 to=$2; shift 2; local t0=$(date +%s); ( cd "$WT" && BIO_V51_LOCKED=1 timeout "$to" "$@" ) > "$O/$n.log" 2>&1; local rc=$?; echo "$n rc=$rc $(( $(date +%s)-t0 ))s" | tee -a "$O/summary.txt"; }
exec 9>/home/bio-dev/bio-release/v51-browser.lock
flock -w 5400 9 || { echo "LOCK TIMEOUT (90 min)" | tee -a "$O/summary.txt"; exit 3; }
echo "queue $L $(git -C "$WT" rev-parse --short HEAD) start $(date -u +%H:%M:%S)" | tee "$O/summary.txt"
run gate-browser 4800 node tools/quality-gate.js browser-p0 browser-tablet-focus browser-hud-compact browser-workstation browser-wb1-criteria browser-menu-visual
run ux-capture 1800 node "$T/tools/qa/ux-capture.js" --root "$WT" --label "$L" --out "$O/ux"
run p0-baseline 3000 node "$T/tools/qa/p0-baseline.js" --root "$WT" --label "queue-$L" --run 1
echo "queue end $(date -u +%H:%M:%S)" | tee -a "$O/summary.txt"
