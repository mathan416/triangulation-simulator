import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { buildGraph, graphDilation, shortestPath } from '../src/analysis/paths.ts';
import { readV1Document } from '../src/io/v1-format.ts';
import { delaunayDivideAndConquer } from '../src/triangulation/delaunay-divide-conquer.ts';
import { greedyTriangulation } from '../src/triangulation/greedy.ts';
import { randomPoints } from './helpers.ts';

test('shortest path and dilation on a square with one diagonal', () => {
  const pts = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }];
  const g = buildGraph(pts, [[0, 1], [1, 2], [2, 3], [0, 3], [0, 2]]);
  const r = shortestPath(g, 1, 3);
  assert.equal(r.graphDistance, 2);
  assert.equal(r.dilation, 2 / Math.SQRT2);
  assert.equal(r.path.length, 3);
  const d = graphDilation(g);
  assert.ok(Math.abs(d.max - Math.SQRT2) < 1e-12);
  assert.deepEqual(d.worstPair, [1, 3]);
});

test('unreachable pairs are Infinity with no path (v1 showed 0 and drew a straight line)', () => {
  const pts = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 5, y: 5 }, { x: 6, y: 5 }];
  const g = buildGraph(pts, [[0, 1], [2, 3]]);
  const r = shortestPath(g, 0, 3);
  assert.equal(r.graphDistance, Infinity);
  assert.equal(r.dilation, Infinity);
  assert.deepEqual(r.path, []);
  assert.equal(graphDilation(g).disconnectedPairs, 4);
});

test('Delaunay dilation stays below the known bound (< 2) on random sets', () => {
  for (let seed = 1; seed <= 5; seed++) {
    const pts = randomPoints(80, seed);
    const t = delaunayDivideAndConquer(pts);
    const d = graphDilation(buildGraph(pts, t.edges));
    assert.ok(d.max >= 1 && d.max < 2, `dilation ${d.max}`);
    const gd = graphDilation(buildGraph(pts, greedyTriangulation(pts).edges));
    assert.ok(gd.max >= 1 && Number.isFinite(gd.max));
  }
});

test('reads the original v1 document "Triang1"', () => {
  const bytes = readFileSync(new URL('../../v1/Triang1', import.meta.url));
  const doc = readV1Document(bytes);
  assert.equal(doc.build, 'march-1998');
  assert.equal(doc.algorithm, 2); // Constricted Delaunay, with no constraints
  assert.equal(doc.mode, 'triangulate');
  assert.deepEqual(doc.points, [{ x: 266, y: -191 }, { x: 346, y: -466 }, { x: 654, y: -474 }, { x: 734, y: -226 }]);
  assert.deepEqual(doc.edges, [[0, 1], [0, 3], [1, 2], [1, 3], [2, 3]]);
  assert.deepEqual(doc.constraints, []);
  // The 1998 result agrees with v2's Delaunay.
  assert.deepEqual(delaunayDivideAndConquer(doc.points).edges, doc.edges);
});

test('v1 reader: constrained links in MFC object format', () => {
  // Synthesised: 2 nodes, 0 links, 2 CConstrainedLink objects (new-class tag, then class back-reference).
  const w = (v: number) => [v & 0xff, v >> 8];
  const d = (v: number) => [v & 0xff, (v >> 8) & 0xff, (v >> 16) & 0xff, (v >>> 24) & 0xff];
  const node = (x: number, y: number) => [...d(0x4109e8), ...d(x), ...d(y), ...d(0)];
  const link = (a: number[], b: number[]) => [...w(0), 0, 0, 0, 0, 0, 0, 0, 0, ...w(2), ...w(2), ...a, ...b];
  const name = [...'CConstrainedLink'].map((c) => c.charCodeAt(0));
  const A = node(0, 0), B = node(100, 0), C = node(50, -80);
  const bytes = Uint8Array.from([
    ...w(2), ...w(1),
    ...w(3), ...w(3), ...A, ...B, ...C,
    ...w(0),
    ...w(2),
    ...w(0xffff), ...w(1), ...w(name.length), ...name, ...link(A, B).slice(2),
    ...w(0x8001), ...link(B, C).slice(2),
  ]);
  const doc = readV1Document(bytes);
  assert.deepEqual(doc.constraints, [[0, 1], [1, 2]]);
});

test('v1 reader: files saved by the final 1998 build (three header words, no rect)', () => {
  // Built byte for byte from CTriangDoc::Serialize / CNodeArray::Serialize / CLink::Serialize
  // in the recovered source (TriangDoc.cpp, 31 March 1998).
  const w = (v: number) => [v & 0xff, v >> 8];
  const d = (v: number) => [v & 0xff, (v >> 8) & 0xff, (v >> 16) & 0xff, (v >>> 24) & 0xff];
  const node = (x: number, y: number, id: number) => [...d(0x4109e8), ...d(x), ...d(y), ...d(id)];
  const arr = (...nodes: number[][]) => [...w(0), ...w(nodes.length), ...nodes.flat()];
  const A = node(0, 0, 0), B = node(100, 0, 1), C = node(50, -80, 2), D = node(50, 80, 3);
  const name = [...'CConstrainedLink'].map((c) => c.charCodeAt(0));
  const bytes = Uint8Array.from([
    ...w(2), ...w(2), ...w(1),                   // m_algorithm, m_nPenWidth, m_triPathMode
    ...arr(A, B, C, D),                          // m_CTDNodes
    ...w(2), ...arr(A, C), ...arr(B, C),         // two edges
    ...w(1), ...w(0xffff), ...w(1), ...w(name.length), ...name, ...arr(A, B), // one constraint, no rect
  ]);
  const doc = readV1Document(bytes);
  assert.equal(doc.build, 'final-1998');
  assert.equal(doc.penWidth, 2);
  assert.equal(doc.points.length, 4);
  assert.deepEqual(doc.edges, [[0, 2], [1, 2]]);
  assert.deepEqual(doc.constraints, [[0, 1]]);
  // The March reading of the same bytes does not account for the whole file.
  assert.throws(() => readV1Document(bytes, 'march-1998'));
});
