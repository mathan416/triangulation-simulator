# A Comparison of the Spanning Ratio of Delaunay and Greedy Triangulations

Iain Bennett. Carleton University School of Computer Science.
Prepared as a requirement for 95.495: Honours Project. Academic advisor: Prosenjit K. Bose.
13 April 1998.

*Transcribed from the printed copy (no digital copy is known to survive). Tables and figures are
reproduced as printed; editorial notes added in 2026 are marked as such.*

## Abstract

A triangulation of a set of nodes is a mesh of triangles created between nodes. An arbitrary
triangulation algorithm could be used, however a "good" triangulation is one where a triangular grid
is as equilateral as possible in order to avoid long and thin triangles [De Floriani et al, 1983].

The aim of this report is to compare how well triangulations approximate the visibility graph using
the spanning ratio. An application was specifically written to triangulate a set of nodes and
calculate the spanning ratio. In the first set of results, data sets are triangulated using Delaunay
and Greedy triangulation algorithms, and the spanning ratio is calculated and compared as the number
of nodes increase. In the second set of results, data sets are triangulated using constrained
Delaunay and Greedy triangulation algorithms, the spanning ratio is calculated and compared as the
number of nodes and constrained edges increase.

The hypothesis states that the spanning ratio should increase if: the mesh is stretched; and as more
nodes and triangles are formed. The spanning ratio could increase or decrease depending on the set of
constrained edges involved in the triangulation. The results indicate that the spanning ratio of the
regular triangulation data set increase when a mesh is stretched, and as more nodes are added. In the
case of the constrained triangulation data set, the overall spanning ratio increased with the number
of nodes, and the spanning ratio decreased with a constant number of nodes, and an increase in the
number of constrained edges.

## Contents of the report (summary)

1. **Introduction.** Applications of triangulations; the aim; the application, *Triangulation
   Simulator*, which computes regular and constrained Delaunay, Greedy and "Triangulation by
   Otectomy" (ear clipping), and calculates the spanning ratio.
2. **Algorithms.**
   - *Delaunay* (2.1.1): an O(n⁴) algorithm based on Geoff Leach's Java applet (RMIT): every triple of
     nodes defines a circle, and the triple is a triangle if no other node lies inside. Chosen for
     readability for students. The report notes that "in a few cases, edges are crossed or missing",
     probably in the point-in-circle test.
   - *Greedy* (2.1.2): all possible edges, sorted by length (quicksort), each added if it crosses no
     edge already added.
   - *Constrained triangulations* (2.1.3): triangulate, remove edges that cross a constraint, and
     re-triangulate the nodes on either side. Correct when the region around a constraint is concave,
     incorrect when it is convex (Fig. 2.1); fixable by repeating the step for newly crossing edges.
     O(n·m) for n edges and m constraints.
   - *Support algorithms* (2.2): quicksort replacing bubble sort; complete and visibility graphs; the
     signed-area test for proper and improper segment intersection [O'Rourke 1994]; Floyd–Warshall
     shortest paths, O(n³); the spanning ratio.
3. **Testing.** Hypothesis, results (below) and discussion.
4. **Conclusion.**

### Spanning ratio (section 2.2.5)

The spanning ratio of a triangulation is the maximum, over all pairs of nodes, of the length of the
shortest path in the triangulation divided by the length of the shortest path in the **visibility
graph** (every pair of nodes joined unless the segment crosses a constrained edge). With no
constraints the visibility graph is the complete graph, so the denominator is the straight-line
distance. A value of 1.00 means the triangulation is as good as the visibility graph; three nodes
always give 1.00. The report cites a maximum of π/2 for Delaunay triangulations [Bose, 1998].

> *Note (2026):* π/2 was the conjectured worst case at the time. Later work showed Delaunay
> triangulations can exceed it (Bose, Devroye, Löffler, Snoeyink and Verma, *Almost all Delaunay
> triangulations have stretch factor greater than π/2*, 2011); the best known upper bound is
> just under 1.998 (Xia, 2013).

## Results

After fixes to the algorithms (bubble sort replaced by quicksort, a faster complete-graph construction,
and a faster cost-matrix set-up for the shortest paths), each data set was triangulated with the
Delaunay and Greedy algorithms and the spanning ratio calculated.

### Table 3.1: Regular triangulations

| Figure | Nodes | Delaunay | Greedy |
|---|---:|---:|---:|
| A-1.1 | 4 | 1.34232 | 1.34232 |
| A-1.2 | 4 | 1.27831 | 1.27831 |
| A-1.3 | 4 | 1.30133 | 1.30133 |
| A-1.4 | 4 | 1.24277 | 1.24277 |
| A-1.5 | 4 | 1.30133 | 1.30133 |
| A-1.6 | 4 | 1.24277 | 1.24277 |
| A-1.7 | 10 | 1.2602 | 1.2602 |
| A-1.8a, A-1.8b | 10 | 1.21887 | 1.23411 |
| A-1.9 | 10 | 1.13862 | 1.13862 |
| A-1.10 | 15 | 1.25473 | 1.25473 |
| A-1.11a, A-1.11b | 15 | 1.17099 | 1.18077 |
| A-1.12a, A-1.12b | 15 | 1.32483 | 1.37423 |
| A-1.13a, A-1.13b | 20 | 1.31684 | 1.37598 |
| A-1.14a, A-1.14b | 20 | 1.30418 | 1.30418 |
| A-1.15 | 20 | 1.22788 | 1.22788 |
| A-1.16a, A-1.16b | 25 | 1.30303 | 1.34301 |
| A-1.17a, A-1.17b | 25 | 1.35861 | 1.35861 |
| A-1.18a, A-1.18b | 25 | 1.25771 | 1.25771 |
| A-1.19a, A-1.19b | 50 | 1.36028 | 1.40619 |
| A-1.20a, A-1.20b | 50 | 1.33567 | 1.33567 |
| A-1.21a, A-1.21b | 100 | 1.37891 | 1.43523 |
| A-1.22a, A-1.22b | 100 | 1.37725 | 1.47145 |
| A-1.23a, A-1.23b | 200 | 1.39443 | 1.43043 |
| A-1.24a, A-1.24b | 300 | 1.38593 | 1.43129 |
| A-1.25a, A-1.25b | 400 | 1.36833 | 1.48512 |
| A-1.26a, A-1.26b | 500 | 1.4945 | 1.52695 |

*(Section 3.3.1 quotes the 500-node Greedy value as 1.52595; the table prints 1.52695.)*

### Table 3.2: Constrained triangulations

| Figure | Nodes | Constrained edges | Delaunay | Greedy |
|---|---:|---:|---:|---:|
| A-2.1 | 4 | 0 | 1.29669 | 1.29669 |
| A-2.2 | 4 | 1 | 1 | 1 |
| A-2.3a, A-2.3b | 8 | 0 | 1.29669 | 1.29669 |
| A-2.4a, A-2.4b | 8 | 1 | 1.09307 | 1.1038 |
| A-2.5 | 8 | 1 | 1.03458 | 1.03458 |
| A-2.6 | 8 | 2 | 1.29669 | 1.29669 |
| A-2.7 | 8 | 4 | 1.02259 | 1.02259 |
| A-2.8 | 20 | 0 | 1.35055 | 1.35055 |
| A-2.9a, A-2.9b | 20 | 4 | 1.17343 | 1.17343 |
| A-2.10 | 20 | 4 | 1.17343 | 1.17343 |
| A-2.11 | 20 | 10 | 1.14691 | 1.14691 |
| A-2.12a, A-2.12b | 50 | 0 | 1.34577 | 1.39784 |
| A-2.13a, A-2.13b | 50 | 4 | 1.34577 | 1.39691 |
| A-2.14a, A-2.14b | 50 | 10 | 1.24983 | 1.39784 |
| A-2.15 | 50 | 28 | 1.15336 | 1.15336 |
| A-2.16a, A-2.16b | 200 | 0 | 1.37999 | 1.52095 |
| A-2.17a, A-2.17b | 200 | 19 | 1.37999 | 1.52095 |
| A-2.18a, A-2.18b | 200 | 38 | 1.37999 | 1.52095 |
| A-2.19a, A-2.19b | 200 | 46 | 1.34948 | 1.52095 |
| A-2.20a, A-2.20b | 500 | 0 | 1.37999 | 1.53772 |
| A-2.21a, A-2.21b | 500 | 85 | 1.37641 | 1.52095 |

Figure 3.1 plots Table 3.1 (spanning ratio against number of nodes); Figure 3.2 plots Table 3.2
(spanning ratios with the numbers of nodes and constrained edges as bars).

## Discussion (summary of section 3.3)

- If no edges differ between the Delaunay and Greedy triangulations, the spanning ratio is the same;
  the more edges differ, the more likely Greedy's ratio is higher. In most cases Greedy's spanning
  ratio was the same as or larger than Delaunay's.
- **Regular triangulations:** the ratio rose with the number of nodes, from 1.13862 at 10 nodes to
  1.4945 (Delaunay) and about 1.526 (Greedy) at 500, and rose when a mesh was stretched (Fig. A-1.1 to
  A-1.6).
- **Constrained triangulations:** the ratio rose with the number of nodes and fell as constrained
  edges were added to the same nodes (50 nodes: 1.34577 with no constraints to 1.15336 with 28).
  Adding constraints does not guarantee a change: the ratio is set by a single pair of nodes, and in a
  large set a new constraint is unlikely to cut that pair's shortest path (the 200-node sets).

## Conclusion

The aim of this report is to compare the spanning ratio of two triangulation algorithms in regular and
constrained form, given the same data set. The hypothesis stated that the spanning ratio should
increase if: the mesh is stretched; and as more nodes and triangles are formed. The spanning ratio
could increase or decrease depending on the set of constrained edges involved in the triangulation.
The results indicate that the spanning ratio of the regular triangulation data set increase when a
mesh is stretched, and as more nodes are added. In the case of the constrained triangulation data
set, the overall spanning ratio increased with the number of nodes, and the spanning ratio decreased
with a constant number of nodes and an increase in the number of constrained edges. Further research
into the constrained Delaunay and Greedy triangulations could find lower and upper bounds on the
spanning ratio for constricted triangulations.

## References

- Bose, P. K. (1998) Private communication.
- Cormen, T. H., Leiserson, C. E., Rivest, R. L. (1990) *Introduction to Algorithms*, MIT Press.
- De Floriani, L. et al. (1983) A Delaunay-Based Method for Surface Approximation, *Eurographics '83*,
  North-Holland, pp. 333–346.
- Dickerson, M. T. et al. (1994) "Fast Greedy Triangulation Algorithms", Middlebury College.
- Jayaweera, S. (1996) Dijkstra's and the Floyd-Warshall Algorithms, Harvey Mudd College.
- Krämer, J. (1995) Delaunay triangulation in two and three dimensions, Wilhelm Schickard Institut für
  Informatik, Universität Tübingen.
- Leach, G. (1996) Delaunay Triangulation Applet, Royal Melbourne Institute of Technology.
- Meng, X. (1997) Network Layer, The University of Texas – Pan American.
- Midtbø, T. (1993) Delaunay triangulation, Norwegian Institute of Technology, University of Trondheim.
- O'Rourke, J. (1994) *Computational Geometry in C*, Cambridge University Press, pp. 1–51.
- Shewchuk, J. (1996) Ruppert's Delaunay Refinement Algorithm, Carnegie Mellon University.
- Su, P. et al. (1995) A Comparison of Sequential Delaunay Triangulation Algorithms, *Proceedings of
  the Eleventh Annual Symposium on Computational Geometry*, ACM, pp. 61–70.
- Anonymous (1998) Recursion and the Quicksort, La Trobe University.

(The original 1990s URLs are omitted; none is still live.)

## Notes on the results (2026)

The original source was later recovered (`../v1/source/`) and its algorithms ported faithfully, bugs
included (`../v1/port/`). Run on random point sets like the thesis's:

- The unconstrained results agree with a correct computation: Delaunay about 1.36–1.38 and Greedy
  about 1.50–1.53 at 100–200 points.
- The 1998 Delaunay occasionally misses an edge (its circle test uses truncated integer centres),
  and because the spanning ratio is a maximum over all pairs, one missing edge can dominate it.
- In the constrained algorithms, edges re-triangulated around a constraint are recorded between the
  wrong nodes in the shortest-path matrix. This inflates the ratio when a constraint cuts across the
  triangulation; when constraints lie along existing edges nothing changes, and the ratio falls as
  constraints are added, exactly the trend reported here. The thesis's values show no sign of the
  bug, so its constraints most likely lay along existing edges, but without the Appendix A data sets
  this cannot be confirmed.

## Appendix C: Software (as submitted)

Three diskettes accompanied the report:

| Disk | Contents |
|---|---|
| 1. Executables and libraries | `readme.txt`, `Triang.exe`, `mfc40.dll`, `msvcrt40.dll` |
| 2. Documentation | `readme.txt`, `soft.doc` / `soft.txt` (software documentation), `prog.doc` / `prog.txt` (programming documentation), in Word 95 and ASCII |
| 3. Source code | `readme.txt`, `carleton_logo.bmp`, `ChildFrm.cpp/.h`, `DistanceDlg.cpp/.h`, `MainFrm.cpp/.h`, `resource.h`, `SpanningDlg.cpp/.h`, `StdAfx.cpp/.h`, `Triang.clw`, `Triang.cpp/.h`, `Triang.mak`, `Triang.mdp`, `Triang.ncb`, `Triang.rc`, `TriangDlg.cpp/.h`, `TriangDoc.cpp/.h` (CNode, CNodeArray, CLink, CConstrainedLink, CCircle, CVector, CTriangDoc), `TriangView.cpp/.h`, `res\Toolbar.bmp`, `res\Triang.ico`, `res\Triang.rc2`, `res\TriangDoc.ico` |

> *Note (2026):* the `Triang.exe` recovered in this repository is dated 4 March 1998, about six weeks
> before the report. It has no spanning-ratio dialog (`SpanningDlg`) and still uses the bubble sort the
> report says was replaced, so it is an earlier build than the one that produced the results above.
> The class list in `TriangDoc.cpp` matches what was recovered by decompilation in `reconstructed/`.
> The source (dated up to 31 March 1998) and both manuals were later found on a diskette labelled
> Disk 2, and are in `../v1/`.
