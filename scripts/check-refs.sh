#!/usr/bin/env bash
# Verifies the read-only reference repositories are unchanged. Exit 1 on any drift.
set -u
ok=0
check() { # path expected-sha
  local p="$1" want="$2"
  if [ ! -d "$p/.git" ]; then echo "SKIP $p (not present in this session)"; return; fi
  local head; head=$(git -C "$p" rev-parse HEAD)
  local dirty; dirty=$(git -C "$p" status --porcelain | wc -l)
  if [ "$head" = "$want" ] && [ "$dirty" = "0" ]; then echo "OK   $p $head clean"; else echo "DRIFT $p head=$head dirty_files=$dirty"; ok=1; fi
}
check /home/user/Harness eb62addd128abb7e6371dd507580b7ece3025632
check /home/user/Stickman 761ee672635e1c4e56acd4668d1f33e9e96ff3bd
exit $ok
