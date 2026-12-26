#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT

if grep -q 'git+ssh' package-lock.json; then
  echo 'package-lock.json contains git+ssh: change the @fluid/ui resolved entry to git+https' >&2
  exit 1
fi

npx tsc --noEmit
npx expo lint
npx jest
npx expo-doctor
npx expo install --check
npx expo export --platform android --output-dir "$out"
