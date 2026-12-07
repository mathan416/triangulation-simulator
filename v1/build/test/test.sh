#!/bin/bash
# Run the rebuilt Triang.exe under Wine and check it against the TypeScript port of the same
# 1998 code (v3/src/triangulation/legacy1998.ts): same edges, same spanning ratio.
#
#   MSVC=/path/to/msvc WINE=/path/to/wine ./test.sh
set -e; set -o pipefail
cd "$(dirname "$0")"
: "${MSVC:?set MSVC as for build.sh}" "${WINE:?set WINE to the wine binary}"
LLVM=${LLVM:-/opt/homebrew/opt/llvm/bin}; LLD=${LLD:-/opt/homebrew/bin}
VC=$(ls -d "$MSVC"/VC/Tools/MSVC/* | tail -1); SDK="$MSVC/Windows Kits/10"; SDKV=$(ls "$SDK/Include" | tail -1)
export WINEPREFIX=${WINEPREFIX:-$PWD/out/wineprefix} WINEDEBUG=-all
mkdir -p out
"$LLVM/clang-cl" --target=i686-pc-windows-msvc /nologo /O2 /MT -Wno-everything /c drive.c /Foout/drive.obj \
  -imsvc "$VC/include" -imsvc "$SDK/Include/$SDKV/ucrt" -imsvc "$SDK/Include/$SDKV/um" -imsvc "$SDK/Include/$SDKV/shared"
"$LLD/lld-link" /nologo /subsystem:console /machine:x86 /out:out/drive.exe out/drive.obj user32.lib \
  /libpath:"$VC/lib/x86" /libpath:"$SDK/Lib/$SDKV/ucrt/x86" /libpath:"$SDK/Lib/$SDKV/um/x86"
[ -d "$WINEPREFIX" ] || "$(dirname "$WINE")/wineboot" -i >/dev/null 2>&1
C="$WINEPREFIX/drive_c/t"; mkdir -p "$C"; cp ../../Triang.exe out/drive.exe "$C/"
for spec in "10 1" "25 2" "60 3" "100 4"; do
  read -r n seed <<< "$spec"
  for m in "1003 delaunay" "1010 greedy"; do
    read -r id meth <<< "$m"
    python3 mkdoc.py "$n" "$seed" "$C/$meth-$n"
    ratio=$(cd "$C" && "$WINE" drive.exe 'C:\t\Triang.exe' "C:\\t\\$meth-$n" "$id" 2>/dev/null | sed -n 's/spanning ratio: \([0-9.]*\).*/\1/p')
    node compare.ts "$C/$meth-$n" "$meth" "$ratio"
  done
done
