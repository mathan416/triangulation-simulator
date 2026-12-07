# A faithful port of the 1998 algorithms, and what their bugs did to the spanning ratio

`triang1998.ts` ports the triangulation and spanning-ratio code of `../source/TriangDoc.cpp`
(31 March 1998) to TypeScript, **bugs included**: 32-bit integer arithmetic that wraps, truncating
integer division, the reused circle object, both clean-up routines exactly as written, the
remove-and-refill constrained insertion, single-precision Floyd–Warshall and `SpanningRatio()`.
`experiment.ts` runs it on random point sets and compares the results with a correct computation.

    node v1/port/experiment.ts      # ~1 minute; writes RESULTS.md

The experiment checks itself first: the port reproduces `Triang1`, the document saved by the 1998
program, and without constraints the node-ID switch makes no difference.

## Three ways to compute the spanning ratio

- **A**: the 1998 code as built.
- **B**: the same code with one bug fixed: edges are mapped to their real nodes (see below).
- **C**: correct: exact Delaunay / constrained Delaunay / greedy (the `v3` library), measured against
  the exact visibility graph.

## Findings

Full tables: [RESULTS.md](RESULTS.md). Points are random integers in the 800 × 900 document, at
least 12 units apart, 6 sets per row.

1. **Unconstrained results (Table 3.1) hold up.** The correct values for random sets (Delaunay
   1.36–1.38 and Greedy 1.50–1.53 at 100–200 points) are close to the thesis's (Delaunay 1.37–1.39,
   Greedy 1.43–1.49). Greedy in the final 1998 code (with quicksort) gives exactly the correct
   greedy triangulation.

2. **The 1998 Delaunay occasionally misses an edge, and one is enough.** Its circle test uses
   integer centres, truncated, and a strict comparison; at every data extent it gets a few edges
   wrong (a handful missing, more extra) in a few thousand. The spanning ratio is a *maximum* over
   all pairs, so one missing edge between nearby points can dominate it: on random sets, A averages
   1.55 at 100 points and 1.81 at 200, against 1.36 for C. The thesis's hand-made data sets
   evidently did not hit this, except possibly the 500-point set (1.4945, higher than the 200–400
   point values), which cannot be checked without the data.

3. **Constrained results (Table 3.2): a node-ID bug.** `CNodeArray::Add` stamps each node with its
   position in the array it is added to. The constrained algorithms collect the points beside a
   constraint into temporary arrays, so the edges they re-triangulate carry IDs 0, 1, 2… of those
   arrays, and `FindShortestPaths`, which indexes the matrix by ID, records them between the wrong
   nodes. The constraint edges themselves come from fresh nodes with ID 0, so they never enter the
   matrix at all. When a constraint cuts across the triangulation this inflates the ratio badly
   (20 points, 4 constraints: A = 3.01 against B = 1.29 and C = 1.30).

4. **But the thesis's constrained trend is what a correct program shows when constraints follow
   existing edges.** With constraints laid along Delaunay edges, nothing is re-triangulated, the
   bug cannot trigger, A = B = C exactly, and the ratio falls as constraints are added (the
   visibility graph loses edges, so its shortest paths lengthen), matching the thesis's finding
   that "the spanning ratio decreased with … an increase in the number of constrained edges". The
   thesis values have no sign of the jumps the bug causes, so its constraints most likely did not
   cut across the triangulation, but without the original data sets this cannot be confirmed.

## Not ported

The user interface, drawing, files, and ear clipping (not used in the thesis results). The random
quicksort pivot is replaced by a stable sort; ties between equal-length edges are therefore broken
by position, which can differ from the 1998 run but does not change the set of edges for points in
general position. Floating point follows the C++ types (float for lengths, double for the circle
radius). The 1998 program may have kept some intermediate results at higher precision than that:
Pentium-era processors did floating-point arithmetic internally with 80 bits, so values that stayed in
the processor between steps were more precise than a stored `float`. This only matters for borderline
comparisons.
