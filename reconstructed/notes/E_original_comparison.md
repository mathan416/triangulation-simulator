# The decompilation against the original source

The original source (`../../v1/source/`, newest file 31 March 1998) turned up after this
decompilation of `Triang.exe` (4 March 1998) was made. This note compares the two.

## Names

The decompilation recovered the classes and their layouts correctly; most method names were
inferred and differ from the originals.

| Decompiled name | Original name |
|---|---|
| `CTriangulateDlg` | `CTriangDlg` |
| `CNodeArray::RemoveDuplicates` | `CNodeArray::CleanUpNodes` |
| `CNodeArray::FindNearest` | `CNodeArray::FindClosestNeighbour` |
| `CNodeArray::FindClosestPair` | `CNodeArray::FindClosestNeighbours` |
| `CTriangDoc::Delaunay` / `Greedy` / `Otectomy` | `DelaunayTriangulation` / `GreedyTriangulation` / `OtectomyTriangulation` |
| `CTriangDoc::EarClip` | `OtectomyTriangulationRecursive` |
| `CTriangDoc::RemoveDuplicateLinks` | `CleanUpEdges` |
| `CTriangDoc::ComputeShortestPaths` / `BuildPath` / `ShowDistances` | `FindShortestPaths` / `Path` / `ShowDistance` |
| `m_bTriangulateMode`, `m_nMethod` | `m_triPathMode`, `m_algorithm` |
| `CCircle::Circumcircle`, `IsInside` | `CCircle::CircumCircle`, `Inside` |

Confirmed exactly: the class hierarchy (`CNode`, `CNodeArray`, `CLink`, `CConstrainedLink`,
`CCircle`, `CVector`, `CTriangDoc`), the 16-byte node and the raw serialisation, the 800 × 900
document, the O'Rourke helpers including the modified `Between()` (false when two points
coincide), the circumcircle arithmetic, and the Floyd–Warshall matrices with 32768 as "no edge".

## What changed between the March build and the final source

- **Greedy:** the bubble sort was replaced by a randomised quicksort, and candidate edges now come
  from a separate `CompleteGraph()` that creates each pair once.
- **Shortest paths:** edges are mapped to matrix rows by node ID instead of by searching for
  coordinates (the thesis: "each node knows its index").
- **New:** `VisibilityGraph()`, `SpanningRatio()` and the Spanning Ratio dialog; a seventh
  "Visibility Graph" option in the Triangulate dialog; new keys (F9 triangulate, F10/F11 modes,
  F12 spanning ratio).

- **File format:** the final build writes three header words (`m_algorithm`, `m_nPenWidth`,
  `m_triPathMode`) where the March build wrote two, so their files are not interchangeable. The
  first word, which the decompilation called a "file version", is in fact the triangulation method
  (`m_algorithm`): `Triang1` stores 2, Constricted Delaunay, which with no constraints gives the
  plain Delaunay triangulation saved in the file.

## Status of the bugs found by the decompilation

Checked against the final source (view and drawing bugs, D1–D9, were not re-checked).

| Finding | Final source |
|---|---|
| B5 Greedy sort bounded by the point count | **Fixed** (quicksort) |
| B6 Greedy stores each edge twice | **Fixed** (`CompleteGraph`) |
| A5 Nodes matched by coordinates, link IDs 0/1 | **Changed**: IDs are used, but see the new bug below |
| A1–A3, B1–B4 Circle test: 32-bit products, truncated centre, strict test, stale circle for collinear points | **Unchanged** (the thesis notes "edges are crossed or missing") |
| A4 `CleanUpNodes` deletes the wrong nodes | **Unchanged** |
| C5 `CleanUpEdges` removes the wrong entries when an edge has three or more copies | **Unchanged** |
| B7/C3 Ear clipping ignores winding | **Unchanged** |
| B12/B13 Constrained variants refill each side with the unconstrained method | **Unchanged** (the thesis's Fig. 2.1 shows the failure) |
| C1/C2 "No path" (32768) turned into 0 in `Path()` | **Unchanged** |
| C4 Uninitialised indices when a click misses a node | **Unchanged** |
| A6 Files store raw vtable pointers | **Unchanged** |

## A bug only the source could show

In the March build there was no spanning ratio, so this could not be seen. In the final source,
`CNodeArray::Add` stamps each node with its position in the array being added to. The constrained
algorithms copy the points beside a constraint into temporary `upper`/`lower` arrays, so the edges
re-triangulated from them carry IDs 0, 1, 2… of those small arrays; `FindShortestPaths` indexes its
matrix by ID and so records those edges between the wrong nodes. The constraint edges are built from
fresh nodes whose ID is 0, so they never enter the matrix. `SpanningRatio()` builds the visibility
graph on top of the same edge array, so both sides of the ratio are affected.

[`../../v1/port/`](../../v1/port/) ports the 1998 algorithms faithfully and measures the effect: when
constraints cut across the triangulation the ratio is inflated (for example 3.01 instead of 1.30);
when they lie along existing edges nothing changes, which is consistent with the thesis's results.
