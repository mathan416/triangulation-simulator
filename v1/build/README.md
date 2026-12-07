# Rebuilding Triang.exe from the 1998 source

`../Triang.exe` is built from [`../source/`](../source/), the final version of the program (dated up to
31 March 1998), which is the version the thesis's results came from. The original was built with Visual C++ 4.0
and needed `MFC40.DLL`. The rebuild uses today's Visual C++ libraries with MFC linked in, so it is a
single file that runs on Windows 7 to 11 (32-bit, so on 64-bit Windows too) with nothing to install.

The program is the 1998 one: same algorithms, same bugs, same dialogs and menus.

## What had to change

**The code: one mechanical edit, in [`modern-mfc.patch`](modern-mfc.patch).** Visual C++ 4.0 accepted
message-map entries that name a handler without its class, such as `ON_COMMAND(ID_APP_ABOUT,
OnAppAbout)`. Standard C++, and every compiler since Visual C++ 2005, needs a member pointer:
`ON_COMMAND(ID_APP_ABOUT, &CTriangApp::OnAppAbout)`. The patch makes that change on 25 lines in
`Triang.cpp`, `TriangDlg.cpp`, `TriangDoc.cpp` and `TriangView.cpp`. Nothing else in the source is
touched, and `../source/` itself is never modified: the build patches a copy.

**The resources missing from the diskette.** Appendix C lists a `res\` folder and `carleton_logo.bmp`
that were not on the recovered diskette. They are taken from the March build (`../Triang-March1998.exe`),
which contains them:

| File | Contents |
|---|---|
| `res/Triang.ico`, `res/TriangDoc.ico` | The program and document icons (32×32 and 16×16, 16 colours), exactly as in the March build |
| `carleton_logo.bmp` | The logo in the About box (80×91, 256 colours), exactly as in the March build |
| `res/Toolbar.bmp` | The toolbar. The final source dropped Cut, Copy and Paste and added a Spanning Ratio button. The other six images are the March build's, pixel for pixel, in the final order. The **Spanning Ratio** image is new, drawn in 2026 in the same style: a detour along edges (black) beside the straight line (red). Made by [`make-toolbar.py`](make-toolbar.py) |
| `res/Triang.rc2` | The standard empty file Visual C++ generated |

## Building

The build runs on macOS or Linux with LLVM (`clang-cl`, `lld-link`, `llvm-rc`) against Microsoft's
Visual C++ headers and libraries, including MFC:

```sh
brew install llvm lld                      # or your platform's LLVM 18+
git clone https://github.com/mstorsjo/msvc-wine
python3 msvc-wine/vsdownload.py --with-mfc yes --architecture x86 x64 --host-arch x64 --dest ~/msvc
MSVC=~/msvc ./build.sh                     # -> out/Triang.exe
```

`vsdownload.py` asks you to accept Microsoft's Build Tools licence. The build is reproducible: the same
toolchain gives a byte-identical `Triang.exe`. `../Triang.exe` was built with the MSVC 14.52.37025
toolset, Windows SDK 10.0.26100 and LLVM 23.1.7.

It is linked at a fixed address, as 1998 executables were (`/dynamicbase:no`). The program saves
nodes as raw memory, including a C++ vtable pointer, and reads them back the same way. That is
harmless while the program always loads at the same address, but address randomisation, on by
default today, would break it.

Two helpers stand in for steps that Visual Studio's own resource compiler does differently, and they
change only temporary copies:

- `rc-compat.py` turns Windows paths (`res\Triang.ico`) into forward slashes and writes MFC's
  `TOOLBAR` statement, which `llvm-rc` does not know, as the identical type-241 resource data.
- `rc-mfc.py` converts MFC's own resource scripts from UTF-16, which `llvm-rc` cannot read.

On Windows, Visual Studio with the MFC component can build the patched copy directly: apply the patch
to a copy of `../source/`, add `res/` and `carleton_logo.bmp`, and build `Triang.rc` and the `.cpp`
files as an MFC application using MFC in a static library.

## Tested

[`test/`](test/) runs the rebuilt program under Wine and checks it against the TypeScript port of the
same 1998 code (`v3/src/triangulation/legacy1998.ts`). A small Windows driver (`test/drive.c`) opens a
generated document, chooses a method in *Triangulate Points*, saves the result with *File > Save*,
and reads the value from the *Spanning Ratio* dialog. The saved edges and the ratio are then compared
with the port's:

| Method | Points | Edges | Spanning ratio | Port |
|---|---:|---:|---:|---|
| Delaunay | 10 | 21 | 1.23725 | identical |
| Greedy | 10 | 21 | 1.29069 | identical |
| Delaunay | 25 | 65 | 1.35881 | identical |
| Greedy | 25 | 65 | 1.41399 | identical |
| Delaunay | 60 | 167 | 1.34314 | identical |
| Greedy | 60 | 167 | 1.51937 | identical |
| Delaunay | 100 | 280 | 2.25979 | identical |
| Greedy | 100 | 282 | 1.47442 | identical |

The 100-point Delaunay shows the 1998 circle-test bug: two pairs of edges cross, so a path has to go
the long way round, and the rebuilt program reproduces it exactly. To run the test:

```sh
MSVC=~/msvc WINE=/path/to/wine ./test/test.sh
```

Wine for macOS is no longer in Homebrew; current builds are published at
[Gcenx/macOS_Wine_builds](https://github.com/Gcenx/macOS_Wine_builds/releases).
