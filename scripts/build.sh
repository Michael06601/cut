#!/usr/bin/env bash
# Makes out/Cut-full.apk (with the AI model) and out/Cut-update.apk (without it).
# Usage: bash scripts/build.sh [--skip-gradle]
# Raise android.versionCode in app.json for every update.
set -euo pipefail
cd "$(dirname "$0")/.."
TOOLS="$HOME/android-tools"
export JAVA_HOME="$(cygpath -m "$TOOLS/jdk/jdk-17.0.21.1+2")" ANDROID_HOME="$(cygpath -m "$TOOLS/asdk")" NODE_ENV=production
BT="$TOOLS/asdk/build-tools/36.0.0"
MODEL="$HOME/Projects/cut-data/llm/$(sed -n "s/^export const MODEL = '\(.*\)';/\1/p" src/ai/engine.ts)"
[ -f "$MODEL" ] || { echo "Model file missing: $MODEL"; exit 1; }
[ "$(stat -c %s "$MODEL")" = "$(sed -n 's/^export const MODEL_BYTES = \([0-9]*\);/\1/p' src/ai/engine.ts)" ] || { echo "MODEL_BYTES in src/ai/engine.ts does not match the model file"; exit 1; }
if [ "${1:-}" != "--skip-gradle" ]; then
  npx expo prebuild --platform android --no-install
  # llama.rn 0.13.1 ships rnllamaBuildFromSource=true, which compiles the whole AI engine and breaks on Windows path length.
  # Its released prebuilt libraries match this version, so use those.
  (cd android && ./gradlew assembleRelease -PrnllamaBuildFromSource=false -PreactNativeArchitectures="${ARCHS:-arm64-v8a,x86_64}" --console=plain)
fi
mkdir -p out
node scripts/pack.js android/app/build/outputs/apk/release/app-release.apk out/update.tmp
KEEP_X86=1 node scripts/pack.js android/app/build/outputs/apk/release/app-release.apk out/emulator.tmp
node scripts/pack.js android/app/build/outputs/apk/release/app-release.apk out/full.tmp "$MODEL"
for k in update emulator full; do
  "$BT/zipalign.exe" -f -P 16 4 out/$k.tmp out/$k.aligned
  rm out/$k.tmp
  cmd.exe //c "$(cygpath -w "$BT/apksigner.bat") sign --ks $(cygpath -w "$TOOLS/cut.keystore") --ks-key-alias cut --ks-pass file:$(cygpath -w "$TOOLS/cut.keypass") --v4-signing-enabled false --out out\\Cut-$k.apk out\\$k.aligned"
  rm out/$k.aligned
done
ls -la out
