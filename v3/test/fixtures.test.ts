import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { shortestPath } from '../src/analysis/paths.ts';
import { edgesConflict } from '../src/geometry/segments.ts';
import { compute, recordFrames } from '../src/ui/compute.ts';
import { parseDocument } from '../src/ui/io.ts';
import { METHODS, type DocState } from '../src/ui/model.ts';
import { assertTriangulation } from './helpers.ts';

/** A document saved from the app by a user: 60 clicked points and a two-segment constraint polyline. */
const { doc } = parseDocument(readFileSync(new URL('./fixtures/user-cdt-two-constraints.json', import.meta.url)));

const crossings = (d: DocState, edges: readonly (readonly [number, number])[]) =>
  edges.filter(([a, b]) => d.constraints.some(([c, e]) => !(a === Math.min(c, e) && b === Math.max(c, e)) && edgesConflict(d.points, a, b, c, e))).length;

test('fixture: every point-set method yields a valid triangulation', () => {
  for (const { id } of METHODS) {
    if (id === 'none' || id === 'ear-clipping' || id.endsWith('-1998')) continue; // the 1998 methods keep their bugs
    const r = compute({ ...doc, method: id });
    assert.equal(r.error, null, id);
    assertTriangulation(doc.points, r);
  }
});

test('fixture: constrained methods never cross the constraints; unconstrained ones do here', () => {
  for (const id of ['cdt', 'greedy-constrained'] as const) assert.equal(crossings(doc, compute({ ...doc, method: id }).edges), 0, id);
  for (const id of ['delaunay-dc', 'greedy'] as const) assert.ok(crossings(doc, compute({ ...doc, method: id }).edges) > 0, id);
});

test('fixture: a constraint forces the shortest path around its end', () => {
  const r = compute({ ...doc, method: 'cdt' });
  const p = shortestPath(r.graph, 24, 38);
  assert.deepEqual(p.path, [24, 20, 38]); // around the end of constraint 20–23
  assert.ok(p.dilation > 4.8 && p.dilation < 4.9);
  const free = shortestPath(compute({ ...doc, method: 'delaunay-dc' }).graph, 24, 38);
  assert.equal(free.path.length, 2); // without constraints they are neighbours
});

test('fixture: animations replay to the computed result', () => {
  for (const id of ['cdt', 'delaunay-dc', 'delaunay-bw', 'delaunay-flip'] as const) {
    const d = { ...doc, method: id };
    const last = recordFrames(d).at(-1)!;
    const got = new Set(last.edges.map(([a, b]) => (a < b ? `${a},${b}` : `${b},${a}`)));
    for (const [a, b] of compute(d).edges) assert.ok(got.has(`${a},${b}`), `${id}: ${a}-${b}`);
  }
});

test('fixture: inside-only with this open polyline explains the empty result', () => {
  const r = compute({ ...doc, insideOnly: true });
  assert.equal(r.triangles.length, 0);
  assert.match(r.warning ?? '', /no constraint loop is closed/);
});
