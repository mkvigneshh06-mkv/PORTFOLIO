#!/usr/bin/env bash
# Every check at once: unit tests, types, and each browser. Build first with `npm run build`.
out=$(mktemp -d)
npm test --silent > "$out/unit" 2>&1 & a=$!
npx astro check > "$out/types" 2>&1 & b=$!
npx playwright test "$@" > "$out/browsers" 2>&1 & c=$!
wait $a; ra=$?; wait $b; rb=$?; wait $c; rc=$?
grep -E "^(✖|ℹ (pass|fail))" "$out/unit"
grep -E "error|- [0-9]+ (errors|warnings)" "$out/types"
grep -vE "^\[[0-9]+/|^$" "$out/browsers" | tail -${LINES_MAX:-60}
echo "unit $ra, types $rb, browsers $rc"
exit $((ra | rb | rc))
