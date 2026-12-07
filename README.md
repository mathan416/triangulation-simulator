# Triangulation Simulator

Honours Project 95.495, Carleton University School of Computer Science (1998).
Iain J.R. Bennett — academic advisor Prosenjit K. Bose.

An interactive simulator for triangulations of point sets and polygons — Delaunay, greedy and
ear clipping ("Otectomy"), with constrained variants — and for measuring how well a
triangulation approximates straight-line distance (shortest paths along edges vs. Euclidean
distance, i.e. its dilation / stretch factor).

## Layout

| Path | What |
|---|---|
| `Triang.exe` | **v1.0** (4 March 1998), Windows / MFC 4.0. The original source is lost. Needs the MFC 4.0 runtime (`MFC40.DLL`, `MSVCRT40.DLL`), which is not included here. |
| `Triang1` | A document saved by v1: four points and their Delaunay triangulation |
| `reconstructed/` | v1 source recovered by decompiling `Triang.exe`, with a bug analysis (`README.md`, `notes/`) |
| `v2/` | **v2**: exact-arithmetic TypeScript library + interactive browser app (`v2/README.md`) |

## Running v2

    cd v2
    npm install
    npm start        # http://localhost:5173/
    npm test
