#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT

npx tsc --noEmit
npx expo lint
npx jest
npx expo-doctor
npx expo install --check
npx expo export --platform android --output-dir "$out"
