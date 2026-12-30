#!/bin/bash
# 浮筏余生 APK 构建（aapt2 + javac + d8 + zipalign + apksigner，无需 Gradle）
set -e
PROJ="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$PROJ/.." && pwd)"
SDK="${ANDROID_SDK:-/home/user/android-sdk}"
if [ -x /home/user/jdk17/bin/javac ]; then export JAVA_HOME=/home/user/jdk17; export PATH="$JAVA_HOME/bin:$PATH"; fi
BT="$SDK/build-tools/34.0.0"
PLATFORM="$SDK/platforms/android-34/android.jar"
OUT="$PROJ/build"
VERSION="1.5.1"
APK_OUT="$ROOT/raft-fan-v${VERSION}.apk"

rm -rf "$OUT"; mkdir -p "$OUT/gen" "$OUT/classes" "$OUT/dex" "$PROJ/assets"
cp "$ROOT/index.html" "$PROJ/assets/index.html"

echo "[1/6] aapt2 compile"
"$BT/aapt2" compile --dir "$PROJ/res" -o "$OUT/res.zip"

echo "[2/6] aapt2 link"
"$BT/aapt2" link -o "$OUT/app-unsigned.apk" -I "$PLATFORM" \
  --manifest "$PROJ/AndroidManifest.xml" -R "$OUT/res.zip" \
  -A "$PROJ/assets" --java "$OUT/gen" --auto-add-overlay

echo "[3/6] javac"
find "$PROJ/src" "$OUT/gen" -name "*.java" > "$OUT/sources.txt"
javac -source 8 -target 8 -encoding UTF-8 -classpath "$PLATFORM" -d "$OUT/classes" @"$OUT/sources.txt" 2>&1 | grep -v "bootstrap class path" | grep -v "^warning" || true
test -f "$OUT/classes/com/raftfan/survival/MainActivity.class"

echo "[4/6] d8"
find "$OUT/classes" -name "*.class" > "$OUT/classes.txt"
"$BT/d8" --lib "$PLATFORM" --min-api 24 --output "$OUT/dex" $(cat "$OUT/classes.txt")

echo "[5/6] package + align"
python3 - "$OUT" <<'PY'
import os, shutil, sys, zipfile
out = sys.argv[1]
src = os.path.join(out, "app-unsigned.apk")
dst = os.path.join(out, "app.apk")
shutil.copyfile(src, dst)
with zipfile.ZipFile(dst, "a", zipfile.ZIP_DEFLATED) as z:
    z.write(os.path.join(out, "dex", "classes.dex"), "classes.dex")
PY
"$BT/zipalign" -f 4 "$OUT/app.apk" "$OUT/app-aligned.apk"

echo "[6/6] sign"
KS="$PROJ/keystore.jks"
if [ ! -f "$KS" ]; then
  keytool -genkeypair -keystore "$KS" -alias raftfan -keyalg RSA -keysize 2048 \
    -validity 10000 -storepass raftfan2026 -keypass raftfan2026 \
    -dname "CN=Raft Fan Studio, OU=Games, O=RaftFan, L=Nanning, ST=Guangxi, C=CN" >/dev/null 2>&1
fi
"$BT/apksigner" sign --ks "$KS" --ks-pass pass:raftfan2026 --key-pass pass:raftfan2026 \
  --out "$APK_OUT" "$OUT/app-aligned.apk"
"$BT/apksigner" verify "$APK_OUT"
echo "APK_BUILD_OK -> $APK_OUT"
