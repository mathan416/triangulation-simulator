# Triangulation Simulator v1.0 — reconstructed source

Recovered from `Triang.exe` (MSVC 4.x / MFC 4.0, unoptimised build, 4 Mar 1998), now kept as
`../Triang-March1998.exe`; `../Triang.exe` is a 2026 rebuild of the final source.
Carleton University, School of Computer Science — Honours Project 95.495.
Iain J.R. Bennett; academic advisor Prosenjit K. Bose.

The thesis this program was written for, *A Comparison of the Spanning Ratio of Delaunay and Greedy
Triangulations*, is transcribed in `../../thesis/README.md`. Its Appendix C lists the original source files
(`TriangDoc.cpp`, `TriangView.cpp`, `TriangDlg.cpp`, `DistanceDlg.cpp`, `SpanningDlg.cpp`, …); this
executable predates the final build and has no spanning-ratio dialog. The original source has since
been recovered (`../source/`); `notes/E_original_comparison.md` compares it with this decompilation. The thesis itself already
reported the Delaunay crossing/missing-edge problem (section 2.1.1) and the constrained-Delaunay
failure on convex regions (Fig. 2.1) that this analysis traces to specific code.

This is a *decompilation*: it reproduces behaviour (bugs included, marked `// BUG:`)
and every function carries its original address as `// @0x......`. Names are inferred.
It is not guaranteed to compile as-is; the resource script (.rc) and resource.h
were not reconstructed.

| File | Contents |
|---|---|
| `TriangApp.cpp`, `MainFrm.cpp`, `ChildFrm.cpp` | MDI app shell, About box |
| `TriangView.h/.cpp` | CScrollView (MM_LOENGLISH, 800×900, y up), drawing, mouse input |
| `Dialogs.cpp` | `CTriangulateDlg` (IDD 132), `CDistanceDlg` (IDD 134) |
| `TriangDoc_part1.cpp` | Serialize, dispatcher, Delaunay, Greedy, ear clipping, constrained variants, Floyd–Warshall |
| `TriangDoc_part2.cpp` | O'Rourke geometry kernel, ear helpers, path rebuild, link bookkeeping, command handlers |
| `Node.h/.cpp` | `CNode` (point), `CNodeArray`, `CCircle`, `CVector` |
| `Link.h/.cpp` | `CLink` (edge), `CConstrainedLink` |
| `notes/*.md` | Per-area analysis with assembly evidence for each bug |

## How the program works

- **Triangulate mode (F11, default):** left-click adds a point; right-click adds a point plus a
  constrained edge from the previous one (draw polylines/polygons).
- **Tools ▸ Triangulate Points (F12):** pick None / Delaunay / Greedy / By Otectomy (ear clipping),
  each with a "Constricted" (constrained) variant.
- **Shortest Path mode (F10):** left-drag from one point to another. Runs Floyd–Warshall over the
  triangulation, draws the path in blue and shows the *straight-line* vs *using-edges* distance
  (i.e. the stretch factor / dilation of the triangulation for that pair).
- Colours: points black, triangulation edges red, constraints green, path blue.
- `Triang1` is a genuine saved document: 4 points + their 5-edge Delaunay triangulation.

## Algorithms as implemented

| Method | Implementation | Complexity |
|---|---|---|
| Delaunay | every triple → circumcircle → keep if empty | O(n⁴) |
| Greedy | all pairs, (attempted) sort by length, add if no crossing | O(n³) |
| Otectomy | O'Rourke ear clipping on points in click order | O(n³) |
| Constrained * | run base method, delete edges crossing each constraint, re-run on each side | — |
| Shortest path | Floyd–Warshall, 32768.0 = ∞ | O(n³) per query |

## Bugs most likely to make "the algorithms not run properly"

Ordered by impact. IDs refer to the notes files (A = data model, B/C = document, D = UI).

1. **Greedy is not greedy (B5).** The bubble sort's bound is the *point* count n, not the
   n(n−1) candidates, and its inner loop starts at index 2. The candidate list is essentially
   unsorted, so you get *a* triangulation but not the greedy one. (This executable is dated
   4 March 1998; the thesis, dated 13 April 1998, says the bubble sort was replaced by quicksort
   before its results were produced, so the published Greedy results are not affected. See
   `../../thesis/README.md`.)
2. **Delaunay empty-circle test is inexact (A1/B1/B2/B3).** The centre is computed in 32-bit ints
   (overflows once points are ~1,500 units apart, i.e. within the 800×900 canvas), truncated by
   integer division, and tested with strict `<`. Result: crossing edges in ~8% of random 12-point
   sets, and both diagonals kept for cocircular points (a 3×3 grid gives 22 edges / 6 crossings).
3. **Collinear triples (A2/B4)** reuse the previous triangle's circle → spurious overlapping edges.
4. **Ear clipping needs counter-clockwise input (B7/C3).** `AreaPoly2` exists but is never called;
   clockwise polygons produce outside diagonals or stop early with no error. EarClip also uses the
   stale array size after removing a vertex (B8/C6) and gives up silently if no ear is found (B9).
5. **Constrained variants are structurally wrong (B12/B13).** Each side of a constraint is refilled
   with plain Delaunay / ear clipping on an unordered point set, so non-convex regions get
   crossings and duplicates.
6. **Shortest path (C1/C2/D1/B15).** Unreachable pairs report "Using edges = 0" and draw a straight
   segment; a plain click (no drag) indexes the matrix with −1 (crash); the matrix is freed with the
   *new* point count after points are added (heap corruption); the drawn path is closed back to the
   start (D2).
7. **Duplicates (A4/C5/B6/D9).** No duplicate-point check on click; `RemoveDuplicates` deletes the
   wrong elements with ≥3 copies; duplicate-link removal skips entries; Greedy stores edges twice.
8. **Stale state (D7/D3).** Adding points doesn't re-triangulate; the first constrained edge in a
   new window starts at an uninitialised point.
9. **Files (A6/B17).** Nodes are saved as raw memory including the vtable pointer, with 16-bit
   counts — files only load in this exact build.

Lesser issues (GDI/heap leaks, menu enable logic, dialog with no default radio) are in the notes.
