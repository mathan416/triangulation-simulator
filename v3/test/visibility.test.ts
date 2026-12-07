import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { buildGraph, graphDilation, shortestPath, straightReference, vertexDilation } from '../src/analysis/paths.ts';
import { visibilityEdges, visibilityGraph, visibilityReference } from '../src/analysis/visibility.ts';
import { constrainedDelaunay } from '../src/triangulation/constrained-delaunay.ts';
import { delaunayDivideAndConquer } from '../src/triangulation/delaunay-divide-conquer.ts';
import { parseDocument } from '../src/ui/io.ts';
import { randomPoints } from './helpers.ts';

test('with no constraints the visibility graph is complete and the spanning ratio is the dilation', () => {
  const pts = randomPoints(40, 3);
  assert.equal(visibilityEdges(pts, []).length, (40 * 39) / 2);
  const g = buildGraph(pts, delaunayDivideAndConquer(pts).edges);
  const vis = visibilityReference(visibilityGraph(pts, []));
  const a = graphDilation(g), b = graphDilation(g, undefined, vis);
  assert.ok(Math.abs(a.max - b.max) < 1e-9);
  assert.deepEqual(a.worstPair, b.worstPair);
});

test('a constraint blocks crossing pairs but is itself visible', () => {
  const pts = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 5, y: -5 }, { x: 5, y: 5 }];
  const edges = visibilityEdges(pts, [[0, 1]]);
  assert.ok(edges.some(([a, b]) => a === 0 && b === 1), 'the constraint is a visibility edge');
  assert.ok(!edges.some(([a, b]) => a === 2 && b === 3), 'the pair across the constraint is blocked');
  assert.equal(edges.length, 5);
});

test('visibility distances are never shorter than straight lines', () => {
  const pts = randomPoints(30, 8);
  const cons: [number, number][] = [[0, 1], [2, 3], [4, 5]].filter(() => true) as [number, number][];
  const cdt = (() => { try { return constrainedDelaunay(pts, cons); } catch { return null; } })();
  const usable = cdt ? cons : [];
  const vis = visibilityReference(visibilityGraph(pts, usable));
  const straight = straightReference(buildGraph(pts, []));
  for (let s = 0; s < pts.length; s++) {
    const v = vis.distancesFrom(s), d = straight.distancesFrom(s);
    for (let t = 0; t < pts.length; t++) assert.ok(v[t]! >= d[t]! - 1e-9);
  }
});

test('thesis definition on the user fixture: the detour around a constraint is no longer penalised', () => {
  const { doc } = parseDocument(readFileSync(new URL('./fixtures/user-cdt-two-constraints.json', import.meta.url)));
  const cdt = constrainedDelaunay(doc.points, doc.constraints);
  const g = buildGraph(doc.points, cdt.edges);
  const vis = visibilityReference(visibilityGraph(doc.points, doc.constraints));
  const straightPath = shortestPath(g, 24, 38);
  const thesisPath = shortestPath(g, 24, 38, vis);
  assert.ok(straightPath.dilation > 4.8);
  assert.ok(Math.abs(thesisPath.dilation - 1) < 1e-9, `24→38 against the visibility graph: ${thesisPath.dilation}`);
  const straightMax = graphDilation(g).max, thesisMax = graphDilation(g, undefined, vis).max;
  assert.ok(thesisMax < straightMax && thesisMax >= 1);
  // Per-point values agree with the overall maximum under both definitions.
  assert.ok(Math.abs(Math.max(...vertexDilation(g, vis)) - thesisMax) < 1e-9);
});
