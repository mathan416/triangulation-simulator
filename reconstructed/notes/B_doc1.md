# Fork B: CTriangDoc, 0x404300–0x407527

The source is reconstructed in `../TriangDoc_part1.cpp`.

How each finding was checked:
- **Simulation** findings were re-run with Python models that copy the assembly's integer and float behaviour. The scripts are in the session scratchpad (`sim/ear.py`, `sim/dela.py`, `sim/dela2.py`).
- **Confirmed** means I read the full disassembly of that code path.
- **Speculative** findings are marked as such.

## Function map

| Addr | Name (inferred) | Meaning |
|---|---|---|
| 0x404300 / 0x40438b / 0x4043d4 / 0x4043ef | CreateObject / GetBaseClass / GetRuntimeClass / operator>> | MFC DYNCREATE boilerplate |
| 0x404416 | `Serialize` | Saves/loads: version WORD, mode WORD, nodes, link count WORD + links, constraint list |
| 0x40462b | `Triangulate` | Clears links and path nodes, then dispatches on `m_nMethod` (+0xF8), then SetModifiedFlag and UpdateAllViews |
| 0x4047f0 | `Delaunay(CNodeArray)` | Brute-force empty-circumcircle over every triple, O(n⁴). Adds 3 links per Delaunay triangle, with duplicates |
| 0x404cb3 | `ConstrainedDelaunay` | Delaunay, then dedupe, then for each constraint: remove crossing links, split their endpoints into left/right, add the constraint, run Delaunay on each side |
| 0x405333 | `Greedy(CNodeArray)` | Builds all candidate pairs, bubble-sorts them (broken), then accepts each candidate that crosses no existing link |
| 0x405808 | `ConstrainedGreedy` | Same template as ConstrainedDelaunay, using Greedy |
| 0x405e33 | `Otectomy(CNodeArray)` | Ear clipping: adds the polygon boundary in click order, then calls EarClip |
| 0x40628a | `EarClip(int n, CNodeArray poly)` | Recursive. Finds the first i where (i, i+2) is a diagonal, adds it, removes vertex i+1, recurses with n-1 |
| 0x406572 | `ConstrainedOtectomy(CNodeArray)` | Same template, refilling each side with EarClip |
| 0x406c0b | `ComputeShortestPaths` | Floyd–Warshall on the link graph (edge weight = Euclidean length). Called by the view in Shortest Path mode (0x402aa4) |

### Dialog and mode mapping

The Triangulate Points dialog stores its choice at +0x60. The radio handlers at 0x403d88–0x403e48 map buttons to values:

| Radio button | Value |
|---|---|
| Delaunay (1003) | 1 |
| Constricted Delaunay (1004) | 2 |
| None (1005) | 0 |
| By Otectomy (1006) | 3 |
| Constricted By Otectomy (1007) | 4 |
| Greedy (1010) | 5 |
| Constricted Greedy (1011) | 6 |

`OnTriangulatePoints` (0x40a495) copies the value to doc+0xF8 and calls `Triangulate`.

The menu commands set doc+0x54: ID 32784 (Triangulate) sets it to 1 via 0x40a747, and ID 32785 (Shortest Path) sets it to 0 via 0x40a727.

## CTriangDoc layout (0x118 bytes)

| Offset | Member |
|---|---|
| +0x54 | `m_bTriangulateMode` (saved as a WORD) |
| +0x58, +0x68, +0x78 | three CNode members (used by the view) |
| +0x88 | `CNodeArray m_nodes` |
| +0xA4 | `CNodeArray` (path nodes, cleared on each triangulation) |
| +0xC0 | `CArray<CLink> m_links` |
| +0xD4 | `CObList m_constraints` |
| +0xF0 | unknown 8-byte object |
| +0xF8 | `m_nMethod` (not saved) |
| +0xFC | version (=2, saved as a WORD) |
| +0x100 | CPoint |
| +0x108 | `m_bMatrices` (Floyd–Warshall matrices allocated) |
| +0x10C | `m_nMatrix` (matrix dimension) |
| +0x110 | `int** via` |
| +0x114 | `float** dist` |

## File format, confirmed against `Triang1`

The file is laid out as follows:

1. `WORD version=2`
2. `WORD mode=1`
3. `WORD count`, then the `CArray` count, then raw 16-byte CNodes `{vptr=0x4109e8, x, y, idx}`
4. `WORD nLinks`, then for each link: `WORD 2`, `WORD 2`, then 2 raw CNodes
5. `WORD 0`: an empty constraint list

`Triang1` holds 4 points and the correct 5-edge Delaunay triangulation of them. I checked the diagonal with an exact in-circle test.

The raw CNode records come from the default `CArray::SerializeElements`, which writes the elements' bytes as-is, vtable pointer included.

## Algorithms

- **Delaunay.** For every triple i<j<k it builds the circumcircle. If no other point lies strictly inside, it adds edges ij, jk and ik. Shared edges come out duplicated, and `RemoveDuplicateLinks` (0x4090e8) is called afterwards.
- **Greedy.** It intends to sort all pairs by length and accept each one that crosses no accepted edge. It does not sort correctly (B5).
- **Otectomy.** O'Rourke-style ear clipping, using Diagonal = InCone && Diagonalie, on the points in click order.
- **Constrained variants (shared template).** For each constraint not already in the triangulation:
  1. Delete every link that crosses it.
  2. Put the endpoints of the deleted links into a left set or a right set, using `Left(c0, c1, p)`.
  3. Add the constraint as a link.
  4. Re-run the base algorithm on each set.
- **Shortest path.** Floyd–Warshall with path reconstruction through the `via` matrix. Nodes are matched to link endpoints by coordinates. Link endpoint indices can't be used for this, because `CNodeArray::Add` at 0x40bb14 overwrites `m_nIndex` with the endpoint's position (0 or 1).

## Bugs

### B1. Delaunay circumcentre is truncated to an integer (confirmed by simulation)

- **Where:** 0x40d36e. The centre is computed with `idiv` (0x40d4e7, 0x40d51a). The radius is then the float distance from that truncated centre to vertex a only.
- **Effect:** points near the circle are misclassified. A model of the assembly produced crossing edges in 5 of 60 random 12-point sets on a 700×500 canvas. An exact predicate on the same inputs produced 0.
- **Fix:** use an exact `int64`/`double` in-circle determinant and drop the centre and radius.

### B2. Cocircular points give crossing diagonals (confirmed by simulation)

- **Where:** 0x40d5f7. The test `r*r > d²` is strict, so a fourth point on the circle counts as outside. Both triangulations of a cocircular quad are accepted.
- **Effect:** a 3×3 grid produces 22 edges with 6 crossings; the correct answer is 16 edges with no crossings. Grids and rectangles are the usual test inputs, so this shows up often.
- **Fix:** add a tie-break (for example, accept a cocircular triangle only if its new edges cross no existing edge), or use symbolic perturbation.

### B3. 32-bit overflow in the circumcentre numerator (confirmed by simulation)

- **Where:** 0x40d480–0x40d50c, which uses `imul` throughout.
- **Example:** for (0,0), (1500,0), (0,-1100) the computed centre x is **-551** instead of 750. Wraparound cancels out unless the final numerator (2·D·Ux) exceeds 2³¹. That happens with large triangles (canvases around 1500 units and up) or near-collinear triples whose circumcentre is far away.

### B4. Collinear triples reuse the previous triple's circle (code path confirmed; effect plausible)

- **Where:** at 0x40d47a, a zero determinant skips the centre update, but the radius is still recomputed (0x40d55e) from the previous triple's centre. The circle object is reused across all triples (constructed once at 0x40482c).
- **Effect:** a stale circle can come out "empty", which adds the three overlapping edges of a degenerate triangle. One of them spans across the middle point.
- **Fix:** `if (D == 0) continue;`.

### B5. Greedy never actually sorts (confirmed)

- **Where:** 0x4054c2–0x40559e. The bubble sort's bounds use `n = nodes.GetSize()` (still in `[ebp-0x34]`, which isn't reassigned until 0x4055ab) instead of the candidate count n(n−1). The inner loop also starts at index 2, so element 0 is never compared.
- **Effect:** edges are accepted roughly in (i, j) index order. The result is a valid triangulation but **not the greedy triangulation**. Edge-length and dilation comparisons against Greedy are therefore invalid.
- **Fix:** sort the whole candidate array, e.g. with `qsort`.

### B6. Greedy stores every edge twice (likely)

- **Where:** candidates include both (i,j) and (j,i). `SegmentsIntersect` treats segments with shared or equal endpoints as not intersecting (0x407ce1 rejects any endpoint equality), so the reversed copy is accepted too. Mode 5 never calls `RemoveDuplicateLinks`.
- **Effect:** the link count and file size double, and shortest-path construction gets slower.
- **Fix:** start the loop at `j = i+1`.

### B7. Otectomy assumes counter-clockwise input (confirmed by simulation)

- **Where:** `InCone` (0x408365) and `Left` (0x408e99, `Area2 > 0`) follow O'Rourke's code, which requires counter-clockwise vertex order. `AreaPoly2` at 0x407bdd was written but is referenced nowhere in the binary.
- **Effect:** with clockwise click order, 1942 of 2000 random star polygons found no ear at all, and only 54 of 2000 came out correct.
- **Fix:** if `AreaPoly2 < 0`, reverse the vertex order.

### B8. EarClip size mismatch (confirmed; minor)

- **Where:** `RemovePolyVertex` (0x4080cd) shifts elements left but never shrinks the array. `InCone` (0x408389) and `Diagonalie` (0x408230) use `poly.GetSize()` (the physical size), while EarClip uses the logical n.
- **Effect:** stale neighbours and phantom edges after the first ear is removed. In simulation, no-ear stops went from 2 to 9 per 2000 polygons.
- **Fix:** shrink the array with `RemoveAt`.

### B9. EarClip stops silently

- **Where:** 0x40628a. If no ear is found, it simply returns and the user sees a partial triangulation with no message.

### B10. Otectomy crashes on an empty document (confirmed code path)

- **Where:** 0x40600b–0x406058 calls `GetAt(0)` and `GetAt(n−1)` with no bounds check (GetAt at 0x40e0a0 has none). With n=0 it dereferences NULL.
- **Effect:** n=0 crashes; n=1 and n=2 produce degenerate links.
- **Fix:** return early when `n < 3`.

### B11. Otectomy leaks memory (confirmed)

- **Where:** 0x405f3f and 0x40609e allocate `new CLink`. The object is copied into `m_links` and the pointer is then dropped.
- **Effect:** n CLinks leak on every run.

### B12. Constrained Delaunay can produce crossing edges (code path confirmed; effect plausible)

- **Where:** 0x405172 and 0x4051b8 call plain `Delaunay(left)` and `Delaunay(right)`. These don't check the new edges against the existing triangulation.
- **Effect:** if the cavity is non-convex, the side's convex hull extends outside it and the new edges cross existing ones. There is also no dedupe afterwards, so the constraint and the cavity's boundary edges are duplicated.
- **Fix:** triangulate the actual cavity polygon, or insert the constraint by edge flips.

### B13. Constrained Otectomy feeds EarClip an unordered vertex set (confirmed)

- **Where:** 0x406a37 and 0x406a7c. The vertices are in link-array order, with c0 and c1 appended; `RemoveDuplicates` keeps the last occurrence of each point. Ear clipping needs the vertices in boundary order.
- **Effect:** EarClip works on a self-intersecting "polygon" and produces wrong or missing diagonals.
- **Fix:** walk the cavity boundary from c0 to c1 on each side.

### B14. Constrained Otectomy skips the "already present" check (confirmed; minor)

- **Where:** unlike the other two variants, it never calls `EdgeExists` (0x40944d).
- **Effect:** a constraint that is already a polygon edge or diagonal is added a second time.

### B15. Floyd–Warshall frees old matrices with the new size (confirmed)

- **Where:** at 0x406c5d, `m_nMatrix` is set to the new node count before the free loop at 0x406c9d uses it.
- **Effect:** if points are added after a shortest-path query, the next query reads past the end of the old row arrays and deletes garbage pointers (heap corruption or crash). If points were removed, the extra rows leak.
- **Fix:** free using the old size, then update it. Also invalidate the matrices in `Triangulate` (+0x108).

### B16. Floyd–Warshall "infinity" is 32768.0f (speculative)

- **Where:** 0x407267.
- **Effect:** path lengths at or above 32768 units are treated as unreachable, and a genuine zero-length edge (duplicate points) counts as "no edge". This is unlikely at normal canvas sizes.
- **Fix:** use `FLT_MAX`.

### B17. File format depends on this exact build (confirmed)

- **Where:** counts and the doc's ints are written as WORDs. Nodes are written as raw bytes, vtable pointer included.
- **Effect:** loading a file in a rebuilt executable writes a stale vtable pointer into every CNode, which crashes on the first virtual call. Counts above 65535 are truncated.
- **Fix:** specialise `SerializeElements` for CNode, or write the fields one by one.

### B18. Side test ignores points on the constraint line (speculative)

- **Where:** the left/right split uses strict `Left`. A crossing link whose endpoint lies exactly on the constraint line isn't recorded properly, and if neither endpoint is strictly left, nothing is recorded but the link is still deleted. This could leave a hole.

### B19. Performance

| Function | Cost |
|---|---|
| Delaunay | O(n⁴) |
| Greedy | O(n²·E) intersection tests on top of the O(n⁴)-shaped bubble sort over n² candidates |
| Floyd–Warshall | O(n²·L) to build adjacency, plus O(n³) |

With a few hundred points every method takes seconds to minutes.

## Noted outside my range (for the forks covering 0x407527+)

`CNodeArray::RemoveDuplicates` (0x40bbdc) has an inner loop bound of `j <= GetSize()` (0x40bcb8 `jl`), one past the end. It's latent, because a match is always found before the loop reaches the end.
