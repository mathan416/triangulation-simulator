# Fork C — CTriangDoc part 2 (0x407527 – 0x40ad7c)

Source reconstruction: `../TriangDoc_part2.cpp`.

## Function map

| Address | Name (inferred) | Notes |
|---|---|---|
| 0x407548 | `FindPath(CNode,CNode)` | wrapper, no callers |
| 0x407610 | `FindPath(CPoint,CPoint)` | called by view mouse-up 0x402abc after Floyd (0x406c0b) |
| 0x407769 | `BuildPath(i,j)` | recursive Floyd–Warshall path reconstruction into `m_path` (+0xa4) |
| 0x407953 | `ShowDistances()` | Distances dialog IDD 134: 1009 straight line, 1008 using edges |
| 0x407ab7 | `Area2(a,b,c)` | int cross product |
| 0x407bdd | `AreaPoly2()` | **never called** |
| 0x407ce1 | `Between(a,b,c)` | also returns FALSE when any two points coincide |
| 0x407fbd | `Collinear` | Area2 == 0 |
| 0x4080cd | `ClipEar(i,n,P)` | shift-left delete; array not shrunk |
| 0x4081b0 | `Diagonal(i,j,P)` | InCone(i,j) && Diagonalie(i,j) |
| 0x40820c | `Diagonalie(i,j,P)` | edge-crossing test against all polygon edges |
| 0x408365 | `InCone(i,j,P)` | O'Rourke InCone |
| 0x408683 | `Intersect(a,b,c,d)` | used by Diagonalie + greedy/constrained algos |
| 0x408a22 | `IntersectProp` | |
| 0x408e99 / 0x408fae | `Left` / `LeftOn` | >0 / >=0 |
| 0x4090be | `Xor` | |
| 0x4090e8 | `RemoveDuplicateLinks()` | run after Delaunay & constrained variants |
| 0x40944d | `LinkExists(CLink)` | linear scan, copies every CLink |
| 0x409767 | `CountLinks(a,b)` | |
| 0x4099db | `CountConstrainedLinks(a,b)` | no callers |
| 0x409c13 / 0x409cdd / 0x409ddc / 0x409e74 | `NewNode / NewNodeArray / NewLink / NewConstrainedLink` | Scribble-style factories |
| 0x409f0c | `RemoveLink(CLink)` | no callers (dead) |
| 0x40a22a | `DeleteContents()` | frees constrained links + Floyd matrices |
| 0x40a391 | `InitDocument()` | pen width 2, doc size 800×900, mode = Triangulate |
| 0x40a419 | `OnOpenDocument()` | base + InitDocument |
| 0x40a459 | `OnEditClearAll` | |
| 0x40a495 | `OnToolsTriangulatePoints` | dialog 132 → `m_nMethod` (+0xf8) → dispatcher 0x40462b |
| 0x40a51e / 0x40a596 / 0x40a60e / 0x40a69d | update-UI handlers | Clear All / Triangulate Points / Shortest Path / Triangulate |
| 0x40a727 / 0x40a747 | mode toggles | `m_bTriangulateMode` (+0x54) = 0 / 1 |
| 0x40a767 – 0x40aa56 | `CNode` ctors, `operator=`, Get/Set Index/Point | |
| 0x40aa84 | `CNode::DrawNode(pDC,r,g,b)` | 10×10 '+' cross |
| 0x40abed | `CNode::Distance` | the only `sqrt` |
| 0x40acc0 | `CNode::Distance2` | squared distance |

Dialog classes:
- `CTriangulateDlg` (IDD 132, ctor 0x403cb0, vtbl 0x410750) has no DDX. BN_CLICKED handlers 0x403d88–0x403e48 set `m_nMethod` (+0x60): Delaunay=1, Constricted Delaunay=2, None=0, Otectomy=3, Constricted Otectomy=4, Greedy=5, Constricted Greedy=6. The dispatcher 0x40462b maps 1→0x4047f0 (+dedupe), 2→0x404cb3, 3→0x405e33, 4→0x406572, 5→0x405333, 6→0x405808. **The mapping is consistent; no mix-up.** The dispatcher clears `m_links` and `m_path` first.
- `CDistanceDlg` (IDD 134, ctor 0x403b00, DoDataExchange 0x403b8e): `DDX_Text(1009, +0x60 float straight)`, `DDX_Text(1008, +0x64 float edges)`.

## Algorithms identified in this range

- **Geometry kernel** is a direct port of O'Rourke, *Computational Geometry in C* (Area2 / Left / LeftOn / Collinear / Between / IntersectProp / Intersect / InCone / Diagonalie / Diagonal). Integer arithmetic; with coordinates ≲ ±1000 there's no 32-bit overflow risk.
- **Ear clipping ("Otectomy")** helpers. The driver 0x40628a (fork B's range) loops `i`, tests `Diagonal(i, i+2)`, adds that link, calls `ClipEar(i+1)` and recurses on n−1. If no ear is found it silently stops.
- **Shortest path = Floyd–Warshall** (matrix build at 0x406c0b, fork B's range). Unconnected = 32768.0f, `next = -1` means direct. It is recomputed on every mouse-up in Shortest Path mode, followed by `FindPath` → `BuildPath` → `ShowDistances`. No Dijkstra.

## BUGS

**C-1 — "Using edges" shows 0 for unreachable pairs (confirmed).**
In `BuildPath` 0x407769, lines 0x40783a–0x407860 do `fld [dist[a][b]]; fcomp [0x41090c]=32768.0; je → mov [dist[a][b]], 0`. That rewrites every "infinity" to 0 on every recursive call. `ShowDistances` (0x407a30–0x407a48) then reads `dist[i][j]` straight into the dialog, so a disconnected pair reports a 0 edge distance. There's also O(L·n²) wasted work.
*Fix:* delete the loop. In `ShowDistances`, show "no path" when `dist == INFINITE`.

**C-2 — Unreachable target drawn as a straight segment (confirmed).**
In `BuildPath`, `next[i][j] == -1` means both "direct edge" and "no path", and the function always appends `i` and `j`. When two nodes are in different components, or there are no links at all, the shortest path drawn is the straight segment between them.
*Fix:* check `dist[i][j] >= INFINITE` before calling `BuildPath`.

**C-3 — Ear clipping assumes counter-clockwise input; orientation is never normalized (confirmed that `AreaPoly2` 0x407bdd has no callers; the effect is by analysis).**
`InCone` (0x408365) uses Left/LeftOn, which assume CCW order in logical coordinates; the mapping mode is y-up, since the saved file `Triang1` has negative y values. The "Otectomy" polygon is `m_nodes` in click order. If you click a non-convex polygon clockwise, convex and reflex vertices swap roles, so exterior diagonals can be accepted. Result: edges outside the polygon, or no ear found and an incomplete triangulation that is silently accepted. Convex polygons work either way, which hides the bug.
*Fix:* `if (AreaPoly2() < 0) reverse(poly)` before triangulating.

**C-4 — Uninitialised indices in `FindPath` (confirmed in code; whether it triggers depends on the view).**
In 0x407610, `iFrom` ([ebp-0x10]) and `iTo` ([ebp-0x1c]) are assigned only on an exact `CPoint ==` match. If the view passes a point that isn't exactly a node, `BuildPath` indexes `m_next` with stack garbage, which means an access violation or nonsense.
*Fix:* initialise both to −1 and return if either is still −1. Similarly, `ShowDistances` uses `m_nodes.Find()` results without checking them.

**C-5 — `RemoveDuplicateLinks` can leave duplicates (confirmed).**
0x4090e8 removes the first matching link (`j` from 0), which may be at `j ≤ i`. The array shifts left, and the outer `i++` then skips the element that moved into slot `i`, so that element's duplicates are never examined. It's also O(L²), and every comparison copy-constructs a `CLink`, which allocates.
*Fix:* search from `j = i+1` and remove the later copies, or use an edge set keyed by (min, max) index.

**C-6 — Ear-clipping helpers use `P.GetSize()`, not the live vertex count (confirmed in code; effect is minor).**
`ClipEar` shifts but never shrinks, so the array tail keeps duplicates of the last vertex. `InCone` and `Diagonalie` compute `n = P.GetSize()` (0x408386, 0x40822d), the stale original size. As a result, the successor of the last live vertex is a duplicate of itself, so every diagonal starting at that vertex is rejected. Diagonalie also tests zero-length tail edges; the coincident-point rejection in `Between` papers over this. The two-ears theorem still guarantees another ear, so it usually works, but it's fragile.
*Fix:* `P.RemoveAt(i)` in `ClipEar`, or pass `n` through.

**C-7 — Minor deviations from O'Rourke (by analysis; degenerate cases only).**
`Diagonal` calls `InCone` only at one end (O'Rourke checks both). The reflex branch of `InCone` uses `Left` where O'Rourke uses `LeftOn`, which is more permissive for collinear points. `Between` treats coincident points as non-intersecting, so two distinct nodes at the same location are never detected as crossing.

**C-8 — Update-UI handlers call `Enable()` three times; only the last counts (confirmed).**
0x40a51e, 0x40a596, 0x40a60e and 0x40a69d all call `pCmdUI->Enable()` with (!constraints.IsEmpty()), (links.GetSize() ≤ 0) and (!nodes.IsEmpty()). In effect every item is enabled iff nodes exist. The apparent intent, disabling "Triangulate Points" once a triangulation exists, is lost. The shortest-path tool is enabled with no edges at all, which leads straight into C-2.
*Fix:* combine the conditions with `&&` / `||` into a single `Enable` call.

**C-9 — Infinity = 32768.0 (speculative / low).**
A real path longer than 32768 logical units would be treated as unreachable. That's unlikely at an 800×900 document size, but it's a magic number; use `FLT_MAX`.

**Non-bugs checked:** the radio → algorithm mapping is correct. Area2, Left, LeftOn, Xor and IntersectProp are correct. `CArray<CLink>::RemoveAt` destructs elements, so there's no leak. `DeleteContents` frees constrained links and the matrices; it uses `delete` rather than `delete[]`, which is benign under MSVC for POD.
