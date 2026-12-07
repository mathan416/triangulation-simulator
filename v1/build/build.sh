#!/bin/bash
# Rebuild Triang.exe from the 1998 source (../source, unchanged) with today's Visual C++ libraries.
#
#   MSVC=/path/to/msvc ./build.sh
#
# MSVC is a Visual C++ install with MFC, e.g. from msvc-wine's vsdownload.py
# (--with-mfc yes --architecture x86). Compiles with LLVM's clang-cl, lld-link and llvm-rc,
# so it runs on macOS or Linux; Homebrew: brew install llvm lld.
# Output: build/out/Triang.exe (32-bit, MFC linked in statically).
set -e; set -o pipefail
cd "$(dirname "$0")"
: "${MSVC:?set MSVC to the Visual C++ install folder}"
LLVM=${LLVM:-/opt/homebrew/opt/llvm/bin}
LLD=${LLD:-/opt/homebrew/bin}
VC=$(ls -d "$MSVC"/VC/Tools/MSVC/* | tail -1)
SDK="$MSVC/Windows Kits/10"
SDKV=$(ls "$SDK/Include" | tail -1)

# 1. A working copy of the original source, with the modern-MFC patch and the missing resources.
rm -rf out; mkdir -p out/src out/obj
cp ../source/*.cpp ../source/*.h ../source/*.rc out/src/
(cd out/src && patch -s -p1 --binary < ../../modern-mfc.patch)
cp -R res out/src/res
cp carleton_logo.bmp out/src/

# 2. Compile (flags follow Triang.mak's release build: WIN32 NDEBUG _WINDOWS _MBCS, /O2, exceptions).
INC=(-imsvc "$VC/include" -imsvc "$VC/atlmfc/include" -imsvc "$SDK/Include/$SDKV/ucrt"
     -imsvc "$SDK/Include/$SDKV/um" -imsvc "$SDK/Include/$SDKV/shared")
for f in out/src/*.cpp; do
  n=$(basename "${f%.cpp}")
  "$LLVM/clang-cl" --target=i686-pc-windows-msvc /nologo /Brepro /c /O2 /MT /EHsc /W1 /GR \
    /D WIN32 /D NDEBUG /D _WINDOWS /D _MBCS /D WINVER=0x0601 /D _WIN32_WINNT=0x0601 /D _CRT_SECURE_NO_WARNINGS \
    -Wno-microsoft -Wno-writable-strings -Wno-c++11-narrowing -Wno-inconsistent-missing-override \
    -Wno-nonportable-include-path -Wno-deprecated-declarations -Wno-unused-local-typedef \
    "${INC[@]}" /Foout/obj/"$n.obj" "$f"
done

# 3. Resources. MFC's own .rc files are UTF-16 with Windows paths, and llvm-rc has no TOOLBAR
#    statement: compile converted copies (rc-mfc.py, rc-compat.py). Triang.rc itself is unchanged.
mkdir -p out/rcinc
cp -R "$VC/atlmfc/include/res" out/rcinc/res
find "$VC/atlmfc/include" -name '*.rc' | while read -r r; do
  rel=${r#"$VC/atlmfc/include/"}; mkdir -p "out/rcinc/$(dirname "$rel")"
  python3 rc-mfc.py "$r" "out/rcinc/$rel"
done
python3 rc-compat.py out/src/Triang.rc out/obj/Triang.rc
"$LLVM/llvm-rc" /nologo -I out/src -I out/rcinc /l 0x409 /d NDEBUG /C 1252 \
  -I "$VC/atlmfc/include" -I "$SDK/Include/$SDKV/um" -I "$SDK/Include/$SDKV/shared" \
  /FO out/obj/Triang.res out/obj/Triang.rc

# 4. Link: Windows 7 or later, 32-bit, MFC and the C runtime linked in statically.
"$LLD/lld-link" /nologo /subsystem:windows,6.01 /machine:x86 /out:out/Triang.exe /opt:ref /Brepro /dynamicbase:no \
  /libpath:"$VC/lib/x86" /libpath:"$VC/atlmfc/lib/x86" \
  /libpath:"$SDK/Lib/$SDKV/ucrt/x86" /libpath:"$SDK/Lib/$SDKV/um/x86" \
  out/obj/*.obj out/obj/Triang.res
echo "Built $(pwd)/out/Triang.exe"
