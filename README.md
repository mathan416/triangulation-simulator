# A Comparison of the Spanning Ratio of Delaunay and Greedy Triangulations

Honours Project 95.495, Carleton University School of Computer Science, 13 April 1998.
Iain J.R. Bennett; academic advisor Prosenjit K. Bose.

The thesis compared how well triangulations approximate the *visibility graph*, measured by the
**spanning ratio**: the worst case, over all pairs of points, of the shortest path along the
triangulation's edges divided by the shortest path in the visibility graph. It built an interactive
simulator, *Triangulation Simulator 1.0*, to triangulate point sets with Delaunay, Greedy and ear
clipping ("Otectomy"), with constrained variants, and to calculate the ratio.

**Findings:** the spanning ratio grew with the number of points (Delaunay 1.14 at 10 points to 1.49 at
500; Greedy up to 1.53) and when a mesh was stretched; Greedy was the same as or worse than Delaunay in
most cases; and adding constrained edges to the same points lowered the ratio. Full text, both results
tables and references: **[docs/thesis.md](docs/thesis.md)**.

This repository holds the recovered 1998 program and its modern successors: v2 rebuilds the
algorithms exactly and correctly, and v3 adds shading, terrain and a 3D view.

![Constrained Delaunay triangulation with its worst-case pair highlighted](docs/images/worst-pair-dilation.png)

*Constrained Delaunay triangulation of 60 points with seven constrained edges (green). The worst
pair, 24 and 56, are only 55 units apart, but a constraint between them forces the shortest
path along edges (purple) round its end: 294 units, a dilation of 5.34.*

## Gallery

| | |
|---|---|
| ![Voronoi diagram overlaid on the Delaunay triangulation](docs/images/voronoi.png) | ![Edge flipping: an illegal edge and its circumcircle](docs/images/edge-flip.png) |
| **Voronoi diagram** (dashed) — the dual of the Delaunay triangulation: one Voronoi edge per Delaunay edge, one vertex per triangle's circumcentre. | **Edge flipping (Lawson).** A left-to-right sweep leaves long, thin triangles; the dashed red edge is illegal because the circled point lies inside the circumcircle, so it is flipped. |
| ![Divide and conquer: merging two halves](docs/images/divide-and-conquer.png) | ![Bowyer–Watson: the cavity of a new point](docs/images/bowyer-watson.png) |
| **Divide and conquer (Guibas–Stolfi).** Both halves are already triangulated; the merge zips them together from the lower tangent upwards, one cross edge (green) at a time. | **Bowyer–Watson.** Inserting the circled point removes every triangle whose circumcircle contains it (red) and reconnects the cavity to the point. Faded points are still to come. |
| ![Constrained Delaunay triangulation of a polygon with a hole](docs/images/constrained-delaunay-hole.png) | |
| **Constrained Delaunay, inside only.** Two constraint loops (green) give a polygon with a hole; only the region between them is triangulated. | |

## Version 3: shading and terrain

![A Delaunay triangulation of rolling hills, shaded by elevation, spinning in the 3D view](docs/images/v3-spin.gif)

*The 3D view spinning: 46 points on rolling hills, Delaunay-triangulated and shaded by elevation,
hill-shaded from the north-west.*

| | |
|---|---|
| ![Volcano terrain with hill-shading and contour lines](docs/images/terrain-contours.png) | ![The same terrain in the 3D view](docs/images/terrain-3d.png) |
| **Terrain.** Give the points heights (rolling hills, a ridge, a volcano or a plane) and the triangulation becomes a surface: hill-shaded, with contour lines (every fifth heavier). The app reports how far the triangulated surface is from the true one. | **3D view.** Drag to orbit, scroll to zoom, adjust the vertical exaggeration. Shortest paths and stretch can also be measured over the surface in 3D. |
| ![Triangle quality shading: greedy](docs/images/quality-greedy.png) | ![Triangle quality shading: Delaunay](docs/images/quality-delaunay.png) |
| **Shade by triangle quality: Greedy.** Darker means a smaller smallest angle; 8 slivers under 10°. | **The same points, Delaunay:** 5 slivers. Delaunay maximises the smallest angle over all triangulations. |

Other shading modes: stretch from a chosen point, worst stretch from each point (Voronoi cells), and the
triangles where two methods disagree. Height error on smooth terrains, 300 random points
(`npm run bench`):

| Terrain | Delaunay | Greedy | Sweep, no flips |
|---|---|---|---|
| Rolling hills | 5.08 | 5.14 | 36.24 |
| Winding ridge | 12.50 | 13.12 | 60.55 |
| Volcano | 3.76 | 4.19 | 28.05 |
| Tilted plane | 0 | 0 | 0 |

## Layout

| Path | What |
|---|---|
| `Triang.exe` | **v1.0** (4 March 1998), Windows / MFC 4.0: an earlier build than the one used for the thesis results (13 April 1998). The original source is lost. Needs the MFC 4.0 runtime (`MFC40.DLL`, `MSVCRT40.DLL`), which is not included here. |
| `Triang1` | A document saved by v1: four points and their Delaunay triangulation |
| `docs/thesis.md` | The thesis: abstract, method, results tables, conclusion and references, transcribed from the printed copy |
| `reconstructed/` | v1 source recovered by decompiling `Triang.exe`, with a bug analysis (`README.md`, `notes/`) |
| `v1/` | **The original 1998 source and documentation**, recovered from the project diskette, with the user manual's screenshots and a faithful port of the algorithms (`v1/README.md`) |
| `v2/` | **v2.0**: exact-arithmetic TypeScript library + interactive browser app (`v2/README.md`) |
| `v3/` | **v3.0** (current): v2 plus shading, terrain and the 3D view (`v3/README.md`) |

## Measuring like the thesis

v2 and v3 report *dilation*: the path along edges divided by the **straight-line** distance. With no
constraints that is exactly the thesis's spanning ratio, because the visibility graph is then the
complete graph. With constraints the thesis divides by the shortest path in the **visibility graph**
instead, which also has to go around the constraints, so v2/v3 report higher values next to
constraints than the thesis would.

## Running the app

    cd v3            # or v2 for version 2.0
    npm install
    npm start        # http://localhost:5173/
    npm test
