# Triangulation Simulator 3

A rewrite of the 1998 Carleton honours project (*Triangulation Simulator v1.0*,
95.495, advisor Prosenjit Bose): an exact triangulation library plus an interactive
browser app. Version 3 adds shading, terrain and a 3D view to version 2 (`../v2/`).
Everything from 1998 (the thesis in full, the original source and manuals, and a faithful port of
the 1998 algorithms) is in [`../v1/`](../v1/README.md).

![Rolling hills, shaded by elevation, spinning in the 3D view](../docs/images/v3-spin.gif)

More screenshots in the [project README](../README.md#gallery).

Requires Node ≥ 23.6 (runs TypeScript directly).

    npm start         # build the app and serve it at http://localhost:5173/
    npm test          # 93 tests, including regressions for each v1 bug
    npm run bench     # timing + dilation comparison
    npm run typecheck

## The app

- **Points tool (1):** click to add, drag to move, right-click / Shift-click to delete.
- **Constraints tool (2):** click points (or empty space) to draw constrained edges; click the
  first point to close a loop; right-click to finish, or right-click an edge to delete it.
  Crossing constraints are refused.
- **Shortest path tool (3):** click two points → path along edges, straight-line vs edge
  distance and the spanning ratio. "Compute spanning ratio" / "Show worst pair" do it for all pairs.
- **Spanning ratio, as the thesis defines it:** a path along the triangulation is compared with the
  shortest path in the *visibility graph* (every pair of points not blocked by a constraint). That
  is the default; "Straight lines (dilation)" compares with straight-line distance instead. The two
  are identical without constraints.
- **The 1998 algorithms:** "Delaunay / Greedy / Constricted Delaunay / Constricted Greedy (1998
  program)" run a faithful port of the original code, bugs included (up to 150 points). They report
  crossing edges and the spanning ratio exactly as the 1998 program computed it; "Difference from
  another method" shading shows where they go wrong.
- **Methods:** Delaunay (divide & conquer, Bowyer–Watson, edge flipping), constrained Delaunay (optionally only
  inside constraint loops – polygons with holes), greedy, constrained greedy, ear clipping.
  Re-triangulates live on every change.
- **Animate:** step through divide-and-conquer merges (dividing line, lower tangent, cross edges,
  deletions), Bowyer–Watson cavities, the sweep + Lawson flips (with the circle that makes each
  edge illegal), greedy candidates, ear clipping and constraint insertion
  (P = play, ← → = step, Esc = back to result). **About** (top right, or press ?) has a quick-start guide,
  the main ideas in plain words, and the project's history; it opens by itself on the first visit.
  Every method animates, including the 1998
  algorithms, at any size: runs longer than 600 steps show every k-th step, always including the
  start and the finished result.
- **Voronoi diagram** overlay (the dual of the Delaunay triangulation).
- **Shade by** (v3): triangle quality (smallest angle), stretch from a point, worst stretch per point
  (Voronoi cells), difference from another method, or elevation. Every mode has a legend.
- **Terrain** (v3): add heights from a model (hills, ridge, volcano, plane) or generate “Terrain”;
  hill-shading, contour lines, a **3D view** (drag to orbit, vertical exaggeration), height error
  against the model, and shortest paths / stretch measured over the surface in 3D.
- **Animated 3D:** entering 3D tilts the map and raises the terrain (and lowers it again on the way
  back); **Spin** turns it like a turntable; and every algorithm animation also plays in 3D, building
  the surface step by step (cavities, flips, merges, ears) on the elevation colours.
- Hover a triangle to see its circumcircle. Wheel to zoom, Space/Alt/middle-drag to pan, F to fit.
- Generators (random, clustered, grid, circle, polygon), undo/redo (⌘Z / ⇧⌘Z), autosave,
  open JSON **or v1 (1998) files**, save JSON, export SVG/PNG.

## What's here

| Module | Notes |
|---|---|
| `geometry/predicates.ts` | Exact `orient` / `inCircle`: fast floating-point filter, BigInt fallback |
| `triangulation/delaunay-bowyer-watson.ts` | Incremental insertion with ghost triangles (no super-triangle); observer hook for animation. O(n²) |
| `triangulation/delaunay-divide-conquer.ts` | Guibas–Stolfi with quad-edges. O(n log n); 100k points ≈ 0.9 s |
| `triangulation/greedy.ts` | Correctly sorted, exact length ties, no duplicate edges |
| `triangulation/ear-clipping.ts` | Either winding, rejects non-simple input, handles straight vertices |
| `analysis/paths.ts` | Dijkstra shortest paths and the spanning ratio over all pairs, against straight lines or another reference |
| `analysis/visibility.ts` | Visibility graph, and the thesis's spanning ratio (against visibility-graph paths) |
| `triangulation/legacy1998.ts` | The 1998 algorithms, ported faithfully (copied from `../v1/port/`) |
| `triangulation/edge-flip.ts` | Sweep triangulation + Lawson flipping to Delaunay (any start triangulation) |
| `analysis/voronoi.ts` | Voronoi diagram as the Delaunay dual (finite edges + rays) and clipped cells |
| `analysis/quality.ts` | Triangle quality (smallest angle, slivers) |
| `analysis/terrain.ts` | Height models, normals, hill-shading, contours, interpolation error |
| `triangulation/mesh.ts` | Directed-edge triangle mesh with O(1) adjacency and flips |
| `triangulation/constrained-delaunay.ts` | CDT by cavity retriangulation (Anglada); even–odd interior extraction |
| `geometry/constraints.ts` | Splits constraints at points they pass through; rejects crossings |
| `io/v1-format.ts` | Reads documents saved by either 1998 build (March or final; detected automatically), including constrained edges |
| `ui/` | Browser app (model + undo, compute + animation recording, renderer, controller) |

Conventions: y axis up (as in v1's MM_LOENGLISH); all results index the caller's point array;
exact duplicates are ignored and reported in `duplicates`.

## Ideas for later
- Bowyer–Watson point location (walking) for O(n log n) expected.
- Minimum-weight triangulation of polygons; Ruppert/Chew quality mesh refinement.
- Constrained ear clipping for polygons with holes; Steiner points where constraints cross.
- More spanners for comparison: Θ-graphs, Yao graphs, bounded-degree Delaunay subgraphs.
