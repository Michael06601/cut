#!/usr/bin/env bash
# Drives the virtual test phone. Usage: source scripts/emu.sh, then: boot, tapt "Label", typ "text", shot name, ui
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -W)"; TOOLS="$(cygpath -m "$HOME/android-tools")"
export ANDROID_HOME="$TOOLS/asdk" ANDROID_AVD_HOME="$TOOLS/avd" MSYS_NO_PATHCONV=1
ADB="$HOME/android-tools/asdk/platform-tools/adb.exe"; OUT="$HERE/out"
boot() { "$HOME/android-tools/asdk/emulator/emulator.exe" -avd cut -no-window -no-audio -no-boot-anim -gpu swiftshader_indirect -memory 3072 -cores 4 > "$OUT/emulator.log" 2>&1 & }
ui() { "$ADB" shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; "$ADB" shell cat /sdcard/u.xml; }
# Taps the first element whose text or description matches exactly, or starts with the label when a second argument is given.
tapt() {
  local at; at=$(ui | node -e '
    const [l, pre] = process.argv.slice(1); let s = ""; process.stdin.on("data", (d) => (s += d)).on("end", () => {
      const u = (x) => x.replace(/&amp;/g, "&").replace(/&#8217;/g, "\u2019").replace(/&quot;/g, "\"");
      for (const m of s.matchAll(/<node [^>]*>/g)) {
        const g = (k) => u((m[0].match(new RegExp(" " + k + "=\"([^\"]*)\"")) || [])[1] || ""), b = g("bounds").match(/\d+/g);
        if ([g("text"), g("content-desc")].some((t) => (pre ? t.startsWith(l) : t === l)) && b) { console.log((+b[0] + +b[2]) >> 1, (+b[1] + +b[3]) >> 1); return; }
      }
    });' "$1" "${2:-}")
  [ -n "$at" ] || { echo "NOT FOUND: $1"; return 1; }
  "$ADB" shell input tap $at
}
typ() { "$ADB" shell input text "${1// /%s}"; }
shot() { "$ADB" exec-out screencap -p > "$OUT/$1.png"; }
# Lists what is on screen.
txt() { ui | grep -oE ' (text|content-desc)="[^"]+"' | sed -E 's/^ (text|content-desc)=//' | awk '!s[$0]++'; }
# Replaces the text of the input with this label: fld "Age" "30"
fld() {
  local at; at=$(ui | grep -oE '<node [^>]*>' | grep 'EditText' | grep -F "content-desc=\"$1\"" | head -1 | grep -oE 'bounds="[^"]*"' | grep -oE '[0-9]+' | tr '\n' ' ')
  [ -n "$at" ] || { echo "NO FIELD: $1"; return 1; }
  set -- "$1" "$2" $at; "$ADB" shell input tap $((($3+$5)/2)) $((($4+$6)/2)); "$ADB" shell input keycombination 113 29; "$ADB" shell input keyevent 67; typ "$2"
}
# Focuses the nth input on screen: inp 1
inp() {
  local at; at=$(ui | grep -oE '<node [^>]*>' | grep EditText | sed -n "${1}p" | grep -oE 'bounds="[^"]*"' | grep -oE '[0-9]+' | tr '\n' ' ')
  [ -n "$at" ] || { echo "NO INPUT $1"; return 1; }
  set -- $at; "$ADB" shell input tap $((($1+$3)/2)) $((($2+$4)/2))
}
