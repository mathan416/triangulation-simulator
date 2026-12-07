import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildGraph, graphDilation, vertexDilation } from '../src/analysis/paths.ts';
import { minAngle, triangleQuality } from '../src/analysis/quality.ts';
import {
  contourLevels, contourSegments, hillshade, interpolationError, terrainFunction, triangleNormal, TERRAINS,
} from '../src/analysis/terrain.ts';
import { voronoiCells } from '../src/analysis/voronoi.ts';
import { delaunayDivideAndConquer } from '../src/triangulation/delaunay-divide-conquer.ts';
import { sweepTriangulation } from '../src/triangulation/edge-flip.ts';
import { greedyTriangulation } from '../src/triangulation/greedy.ts';
import { randomPoints } from './helpers.ts';

const area = (poly: readonly { x: number; y: number }[]) =>
  Math.abs(poly.reduce((s, p, i) => { const q = poly[(i + 1) % poly.length]!; return s + p.x * q.y - q.x * p.y; }, 0)) / 2;

test('triangle quality: equilateral is 60°, Delaunay maximises the smallest angle', () => {
  const eq = [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 1, y: Math.sqrt(3) }];
  assert.ok(Math.abs(minAngle(eq, [0, 1, 2]) - 60) < 1e-9);
  for (let seed = 1; seed <= 10; seed++) {
    const pts = randomPoints(80, seed);
    const dt = triangleQuality(pts, delaunayDivideAndConquer(pts).triangles);
    for (const other of [greedyTriangulation(pts).triangles, sweepTriangulation(pts).triangles]) {
      assert.ok(dt.worst >= triangleQuality(pts, other).worst - 1e-9, `seed ${seed}`);
    }
  }
});

test('Voronoi cells tile the box, are convex, and contain their site', () => {
  const pts = randomPoints(150, 4);
  const box = { x0: -100, y0: -100, x1: 1100, y1: 1100 };
  const cells = voronoiCells(pts, delaunayDivideAndConquer(pts).edges, box);
  const total = cells.reduce((s, c) => s + area(c), 0);
  assert.ok(Math.abs(total - 1200 * 1200) < 1e-6 * 1200 * 1200, `cells cover the box (${total})`);
  cells.forEach((c, i) => {
    const p = pts[i]!;
    for (let k = 0; k < c.length; k++) {
      const u = c[k]!, v = c[(k + 1) % c.length]!;
      // Counter-clockwise box clipped by half-planes stays CCW and convex: site on the left of every edge.
      assert.ok((v.x - u.x) * (p.y - u.y) - (v.y - u.y) * (p.x - u.x) >= -1e-6, `site ${i} inside its cell`);
    }
  });
});

test('a plane is reproduced exactly by any triangulation; contours lie on their level', () => {
  const f = terrainFunction('plane', 3);
  const pts = randomPoints(120, 5);
  const h = pts.map((p) => f(p.x, p.y));
  for (const t of [delaunayDivideAndConquer(pts), greedyTriangulation(pts), sweepTriangulation(pts)]) {
    const e = interpolationError(pts, h, t.triangles, f);
    assert.ok(e.samples > 1000);
    assert.ok(e.rms < 1e-9 && e.max < 1e-9, `plane error ${e.max}`);
  }
  const dt = delaunayDivideAndConquer(pts);
  const { levels } = contourLevels(Math.min(...h), Math.max(...h));
  const segs = contourSegments(pts, h, dt.triangles, levels);
  assert.ok(segs.length > 50);
  for (const s of segs) {
    assert.ok(Math.abs(f(s.a.x, s.a.y) - s.level) < 1e-9 && Math.abs(f(s.b.x, s.b.y) - s.level) < 1e-9);
  }
});

test('contour levels are "nice" and span the range', () => {
  const { interval, levels } = contourLevels(13, 247);
  assert.equal(interval, 20);
  assert.deepEqual([levels[0], levels.at(-1)], [20, 240]);
  assert.deepEqual(contourLevels(5, 5).levels, []);
});

test('hillshade: facing the light is brightest, flat ground is sin(altitude)', () => {
  assert.ok(Math.abs(hillshade([0, 0, 1]) - Math.sin(Math.PI / 4)) < 1e-12);
  const towardLight: [number, number, number] = [-Math.sin(Math.PI / 4) * Math.cos(Math.PI / 4), Math.cos(Math.PI / 4) * Math.cos(Math.PI / 4), Math.sin(Math.PI / 4)];
  assert.ok(Math.abs(hillshade(towardLight) - 1) < 1e-12);
  const pts = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 10 }];
  const n = triangleNormal(pts, [0, 0, 0], [0, 1, 2]);
  assert.deepEqual(n.map((v) => Math.abs(v)), [0, 0, 1]);
});

test('terrain models are deterministic per seed and smooth', () => {
  for (const { id } of TERRAINS) {
    const f = terrainFunction(id, 9), g = terrainFunction(id, 9);
    assert.equal(f(300, 200), g(300, 200));
    assert.ok(Math.abs(f(300, 200) - f(300.01, 200)) < 1, id);
  }
});

test('on smooth terrain, Delaunay interpolates better than the sliver-heavy sweep', () => {
  let wins = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const f = terrainFunction('hills', seed);
    const pts = randomPoints(200, seed + 50).map((p) => ({ x: p.x, y: p.y * 0.8 }));
    const h = pts.map((p) => f(p.x, p.y));
    const dt = interpolationError(pts, h, delaunayDivideAndConquer(pts).triangles, f);
    const sw = interpolationError(pts, h, sweepTriangulation(pts).triangles, f);
    if (dt.rms < sw.rms) wins++;
  }
  assert.ok(wins >= 7, `Delaunay better in ${wins}/8`);
});

test('3D distances: stretch over terrain is still ≥ 1 and vertex dilation matches the graph maximum', () => {
  const f = terrainFunction('volcano', 2);
  const pts = randomPoints(70, 8);
  const h = pts.map((p) => f(p.x, p.y));
  const edges = delaunayDivideAndConquer(pts).edges;
  const g3 = buildGraph(pts, edges, h);
  const d = graphDilation(g3);
  assert.ok(d.max >= 1 && Number.isFinite(d.max));
  const perVertex = vertexDilation(g3);
  assert.ok(Math.abs(Math.max(...perVertex) - d.max) < 1e-9);
  // A 3D edge is never shorter than its 2D shadow.
  const g2 = buildGraph(pts, edges);
  g3.adjacency.forEach((adj, v) => adj.forEach(([u, w], k) => assert.ok(w >= g2.adjacency[v]![k]![1] - 1e-12 && u === g2.adjacency[v]![k]![0])));
});
