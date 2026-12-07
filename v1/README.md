# Triangulation Simulator 1.0: original source and documentation

Recovered from the project diskette in December 2026.

| Path | What |
|---|---|
| `source/` | The original Visual C++ 4.0 / MFC source, files dated 24 January to 1 April 1998 |
| `docs/software-documentation.md` | The user manual, converted from Word 95, with its 1998 screenshots |
| `docs/programming-documentation.md` | The programmer's guide: every class, member and algorithm |
| `docs/images/` | Screenshots of the program running on Windows 95, extracted from the manual |
| `port/` | A faithful TypeScript port of the 1998 algorithms and an experiment on how their bugs affect the spanning ratio |

![The Spanning Ratio dialog, 1998](docs/images/fig12-spanning-ratio.png)

## About the source

- It is **later than the recovered `Triang.exe`** (4 March 1998, in the repository root): the newest
  file, `TriangDoc.cpp`, is dated 31 March 1998, close to the thesis results (13 April). It adds the
  spanning ratio (`SpanningDlg`, `SpanningRatio()`), the visibility graph, the complete graph, and
  quicksort for the greedy triangulation.
- The thesis's Appendix C lists the source on "Disk 3"; this diskette is labelled Disk 2 and holds
  the documentation and the source together. A few files listed in the appendix (`Triang.clw`,
  `res\`, `carleton_logo.bmp`) are not on it, so it will not build as it stands. `Triang.ncb`, the
  IDE's browse database, is omitted here.
- Files are kept byte for byte (Windows line endings).

## How it compares with the decompilation

`../reconstructed/` was decompiled from the March executable before this source turned up. The
match is close: the same classes, members and algorithms, down to the modified `Between()` and the
exact circumcircle formula. Details, and which bugs were fixed by the final version, are in
[`../reconstructed/notes/E_original_comparison.md`](../reconstructed/notes/E_original_comparison.md).
