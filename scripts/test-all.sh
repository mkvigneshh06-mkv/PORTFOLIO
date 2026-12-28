#!/usr/bin/env bash
# Every check at once: unit tests, types, and each browser in its own process.
# Build first with `npx astro build`. Extra arguments go to Playwright, e.g. `pages`.
out=$(mktemp -d)
declare -A pid
npm test --silent > "$out/unit" 2>&1 & pid[unit]=$!
npx astro check > "$out/types" 2>&1 & pid[types]=$!
# The slower browsers get more workers, so all four finish at about the same time.
declare -A workers=([chrome]=3 [phone]=3 [firefox]=5 [webkit]=4)
for b in chrome phone firefox webkit; do
  npx playwright test --project=$b --workers=${workers[$b]} --output="test-results/$b" "$@" > "$out/$b" 2>&1 & pid[$b]=$!
done
bad=0
for k in unit types chrome phone firefox webkit; do
  wait "${pid[$k]}"; code=$?
  bad=$((bad | code))
  case $k in
    unit) line=$(grep -E "^ℹ (pass|fail)" "$out/$k" | tr '\n' ' ') ;;
    types) line=$(grep -E "^- [0-9]+ (errors|warnings)" "$out/$k" | tr '\n' ' ') ;;
    *) line=$(grep -E "^ +[0-9]+ (passed|failed|flaky|skipped)" "$out/$k" | tr '\n' ' ') ;;
  esac
  echo "$k: exit $code  $line"
  [ $code -ne 0 ] && grep -vE "^\[[0-9]+/|^$" "$out/$k" | head -${LINES_MAX:-45}
done
exit $bad
