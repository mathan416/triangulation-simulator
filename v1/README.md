# Version 1 (1998): Triangulation Simulator 1.0

The program from the original honours project, with its source and manuals, and the 2026 work that
recovered and checked them. The thesis itself is in its own folder, [`thesis/`](../thesis/README.md).

**[A Comparison of the Spanning Ratio of Delaunay and Greedy Triangulations](../thesis/README.md)**
Iain Bennett, Carleton University School of Computer Science, 95.495 Honours Project,
13 April 1998. Academic advisor: Prosenjit K. Bose.

![Triangulated points and their spanning ratio, from the 1998 user manual](docs/images/fig12-spanning-ratio.png)

## Contents

| Path | What | Origin |
|---|---|---|
| [`../thesis/`](../thesis/README.md) | **The thesis, in full** (now in its own top-level folder): abstract, algorithms, testing, both results tables, the five figures, conclusion, references and Appendix C | Transcribed from the printed copy |
| [`docs/software-documentation.md`](docs/software-documentation.md) | The user manual, with its 12 screenshots | Project diskette (Word 95) |
| [`docs/programming-documentation.md`](docs/programming-documentation.md) | The programmer's guide: every class, member and algorithm | Project diskette (Word 95) |
| [`source/`](source/) | The original Visual C++ 4.0 / MFC source, dated up to 31 March 1998 | Project diskette |
| `Triang.exe` | The program, built 4 March 1998 | Found on its own, before the diskette |
| `Triang1` | A document saved by the program: four points and their Delaunay triangulation | Found with `Triang.exe` |
| [`reconstructed/`](reconstructed/) | C++ recovered by decompiling `Triang.exe`, with a bug analysis | 2026, before the source turned up |
| [`port/`](port/) | A faithful TypeScript port of the 1998 algorithms and an experiment on how their bugs affect the spanning ratio | 2026 |

## The program

Triangulation Simulator 1.0 ran on Windows 95/98/NT 4.0 (a 486 or Pentium with 8 MB of memory). In
*points mode* you plot points with the left mouse button and constrained edges with the right; the
*Triangulate Points* dialog (F9) offers Delaunay, Greedy and Triangulation by Otectomy (ear clipping),
each with a "Constricted" (constrained) version, plus the visibility graph; *shortest path mode*
(F11) shows the path between two points with its straight-line and along-the-edges lengths; and
*Spanning Ratio* (F12) computes the spanning ratio of the triangulation. The [user
manual](docs/software-documentation.md) shows each step.

It needs the MFC 4.0 runtime (`MFC40.DLL`, `MSVCRT40.DLL`), which is Microsoft's and not included.

### The source

- The source is **later than `Triang.exe`**: the newest file, `TriangDoc.cpp`, is dated 31 March 1998,
  close to the thesis results. It adds the spanning ratio (`SpanningDlg`, `SpanningRatio()`), the
  visibility graph, the complete graph, and quicksort for the greedy triangulation, all described in
  the thesis.
- Appendix C of the thesis lists the source on "Disk 3"; the recovered diskette is labelled Disk 2 and
  holds the documentation and source together. A few listed files (`Triang.clw`, `res\`,
  `carleton_logo.bmp`) are not on it, so it does not build as it stands. `Triang.ncb`, the IDE's
  browse database, is omitted here. Files are kept byte for byte, with Windows line endings.
- The documents saved by the two builds differ: the March build writes two header words (the chosen
  algorithm and the mode), the final source three (algorithm, pen width, mode). `Triang1` is in the
  March format, which v2 and v3 can open.

## How the 1998 material was recovered

1. **Decompiling `Triang.exe`** ([`reconstructed/`](reconstructed/)): the executable was disassembled
   and its classes, algorithms and file format reconstructed as C++, with a list of bugs
   ([`reconstructed/README.md`](reconstructed/README.md)).
2. **The thesis** was transcribed from photographs of the printed copy (Appendices A and B, the
   figures of each data set, were not photographed).
3. **The diskette** gave the source and both manuals. The manuals were converted from Word 95; their
   tables were rebuilt from Word's own cell marks and their screenshots extracted from inside the
   files. Contact details and the university crest are omitted.
4. **The decompilation was checked against the source**
   ([`reconstructed/notes/E_original_comparison.md`](reconstructed/notes/E_original_comparison.md)):
   the classes, layouts and algorithms match, down to the details of the geometry code; the note maps
   the inferred names to the real ones and records which bugs were fixed between March and the final
   version.

## How the bugs affected the results

The algorithms of the final source were ported faithfully, bugs included, and run on random point
sets like the thesis's ([`port/`](port/), results in [`port/RESULTS.md`](port/RESULTS.md)):

- **The unconstrained results (Table 3.1) hold up.** A correct computation gives Delaunay about
  1.36–1.38 and Greedy about 1.50–1.53 at 100–200 points, close to the thesis.
- **The 1998 Delaunay occasionally misses an edge.** Its circle test uses truncated integer centres
  (the thesis's "edges are crossed or missing"). The spanning ratio is a maximum over all pairs, so one
  missing edge can dominate it; the thesis's hand-made data sets mostly avoided this.
- **The constrained algorithms have a node-ID bug.** Edges re-triangulated around a constraint are
  recorded between the wrong nodes in the shortest-path matrix, and constraint edges never enter it.
  This inflates the ratio when a constraint cuts across the triangulation. When constraints lie along
  existing edges nothing changes, and the ratio falls as constraints are added: exactly the trend in
  Table 3.2. The thesis values show no sign of the bug, so its constraints most likely lay along
  existing edges; without the Appendix A data sets this cannot be confirmed.

## Bugs, at a glance

| Bug | In `Triang.exe` (March) | In the final source |
|---|---|---|
| Greedy's bubble sort bounded by the point count | yes | fixed (quicksort) |
| Greedy stores each edge twice | yes | fixed |
| Delaunay circle test: integer products, truncated centre, strict test, stale circle | yes | yes |
| Duplicate-point and duplicate-edge clean-up remove the wrong entries | yes | yes |
| Ear clipping assumes counter-clockwise input | yes | yes |
| Constrained variants refill each side with the unconstrained method | yes | yes |
| "No path" stored as 0; uninitialised indices when a click misses | yes | yes |
| Edges and constraints get the wrong node IDs in the spanning ratio | (no spanning ratio) | yes |
| Files store raw memory pointers | yes | yes |

Every one of these is fixed in v2 and v3, which use exact arithmetic and correct algorithms throughout.
