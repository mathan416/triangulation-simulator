/**
 * How much do the 1998 program's bugs change its spanning ratios?
 *
 * For random point sets like the thesis's (integer points in the 800 × 900 document),
 * compare three computations of the spanning ratio:
 *   A. the 1998 code as built (faithful port, ./triang1998.ts);
 *   B. the same code with only the node-ID bug fixed (edges mapped to their real nodes);
 *   C. a correct computation: exact Delaunay / constrained Delaunay / greedy from v3,
 *      measured against the exact visibility graph.
 * Run:  node v1/port/experiment.ts          (writes v1/port/RESULTS.md)
 */

import { writeFileSync } from 'node:fs';
import { buildGraph, dijkstra } from '../../v3/src/analysis/paths.ts';
import { edgesConflict } from '../../v3/src/geometry/segments.ts';
import type { Edge, Point } from '../../v3/src/geometry/types.ts';
import { constrainedDelaunay } from '../../v3/src/triangulation/constrained-delaunay.ts';
import { delaunayDivideAndConquer } from '../../v3/src/triangulation/delaunay-divide-conquer.ts';
import { greedyTriangulation } from '../../v3/src/triangulation/greedy.ts';
import { Doc1998, intersect, spanningRatio1998 } from './triang1998.ts';

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Integer points in the 1998 document (MM_LOENGLISH, 800 × 900 units, y negative),
 * at least 12 units apart, like points placed by hand with the mouse.
 */
function points(n: number, seed: number): Point[] {
  const r = rng(seed), out: Point[] = [];
  while (out.length < n) {
    const p = { x: 10 + Math.floor(r() * 780), y: -10 - Math.floor(r() * 880) };
    if (out.every((q) => Math.hypot(q.x - p.x, q.y - p.y) >= 12)) out.push(p);
  }
  return out;
}

/**
 * Non-crossing constraints between nearby points, as a user would draw them.
 * `along`: only pick edges of the Delaunay triangulation (constraints that change nothing
 * in the triangulation and so never trigger re-triangulation).
 */
function constraints(pts: Point[], m: number, seed: number, along = false): Edge[] {
  const r = rng(seed * 7919 + 13), out: Edge[] = [];
  const dt = along ? new Set(delaunayDivideAndConquer(pts).edges.map(([a, b]) => `${a},${b}`)) : null;
  const node = (i: number) => ({ x: pts[i]!.x, y: pts[i]!.y, id: 0 });
  for (let tries = 0; out.length < m && tries < m * 200; tries++) {
    const i = Math.floor(r() * pts.length);
    const near = pts.map((p, j) => [j, Math.hypot(p.x - pts[i]!.x, p.y - pts[i]!.y)] as const)
      .filter(([j]) => j !== i).sort((a, b) => a[1] - b[1]).slice(0, 8);
    const j = near[Math.floor(r() * near.length)]![0];
    const e: Edge = i < j ? [i, j] : [j, i];
    if (out.some(([a, b]) => a === e[0] && b === e[1])) continue;
    if (dt && !dt.has(`${e[0]},${e[1]}`)) continue;
    if (out.some(([a, b]) => edgesConflict(pts, a, b, e[0], e[1]) || intersect(node(a), node(b), node(e[0]), node(e[1])))) continue;
    out.push(e);
  }
  return out;
}

/** Correct spanning ratio: max over pairs of (path in triangulation) / (path in visibility graph). */
function trueRatio(pts: Point[], triEdges: readonly Edge[], cons: readonly Edge[]): number {
  const vis: Edge[] = [];
  for (let i = 0; i < pts.length; i++) {
    for (let j = i + 1; j < pts.length; j++) {
      if (!cons.some(([a, b]) => !(a === i && b === j) && edgesConflict(pts, i, j, a, b))) vis.push([i, j]);
    }
  }
  const gT = buildGraph(pts, triEdges), gV = buildGraph(pts, vis);
  let max = 0;
  for (let s = 0; s < pts.length; s++) {
    const dT = dijkstra(gT, s).dist, dV = dijkstra(gV, s).dist;
    for (let t = 0; t < pts.length; t++) if (t !== s && dV[t]! > 0) max = Math.max(max, dT[t]! / dV[t]!);
  }
  return max;
}

function correct(pts: Point[], cons: Edge[], method: 'delaunay' | 'greedy'): number {
  const edges = method === 'delaunay'
    ? (cons.length ? constrainedDelaunay(pts, cons).edges : delaunayDivideAndConquer(pts).edges)
    : greedyTriangulation(pts, { constraints: cons }).edges;
  return trueRatio(pts, edges, cons);
}

const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
const fmt = (x: number) => (Number.isFinite(x) ? x.toFixed(4) : '∞');

// ---------------------------------------------------------------------------
// Sanity check: the port reproduces the document saved by the 1998 program.
{
  const triang1 = [{ x: 266, y: -191 }, { x: 346, y: -466 }, { x: 654, y: -474 }, { x: 734, y: -226 }];
  const doc = new Doc1998(triang1);
  doc.delaunay(doc.nodes);
  doc.cleanUpEdges();
  const got = doc.edges.map((e) => [e.a, e.b].map((p) => triang1.findIndex((q) => q.x === p.x && q.y === p.y)).sort().join('-')).sort();
  const want = ['0-1', '0-3', '1-2', '1-3', '2-3'];
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`port does not reproduce Triang1: ${got}`);
}

const SEEDS = 6;
const lines: string[] = [];
const log = (s = '') => { lines.push(s); console.log(s); };

log('# How the 1998 bugs affect the spanning ratio');
log();
log(`Random integer point sets in the 1998 document (points at least 12 units apart, as if placed by hand), ${SEEDS} per row (mean spanning ratio).`);
log('**A** = 1998 code as built (faithful port). **B** = same code with only the node-ID bug fixed.');
log('**C** = correct: exact triangulation and exact visibility graph (v3 library).');
log();

// Table 3.1 analogue: no constraints. A and B must agree (the ID bug needs constraints).
log('## Regular triangulations (cf. Table 3.1)');
log();
log('| Nodes | Delaunay A | Delaunay C | Greedy A | Greedy C |');
log('|---:|---:|---:|---:|---:|');
for (const n of [10, 25, 50, 100, 200]) {
  const acc = { dA: [] as number[], dC: [] as number[], gA: [] as number[], gC: [] as number[] };
  for (let s = 1; s <= SEEDS; s++) {
    const pts = points(n, n * 1000 + s);
    const dA = spanningRatio1998(pts, [], 'delaunay', true).ratio;
    const dB = spanningRatio1998(pts, [], 'delaunay', false).ratio;
    if (Math.abs(dA - dB) > 1e-6) throw new Error('without constraints the ID switch must not matter');
    acc.dA.push(dA);
    acc.dC.push(correct(pts, [], 'delaunay'));
    acc.gA.push(spanningRatio1998(pts, [], 'greedy', true).ratio);
    acc.gC.push(correct(pts, [], 'greedy'));
  }
  log(`| ${n} | ${fmt(mean(acc.dA))} | ${fmt(mean(acc.dC))} | ${fmt(mean(acc.gA))} | ${fmt(mean(acc.gC))} |`);
}
log();

// Table 3.2 analogue: constrained triangulations.
log('## Constrained triangulations (cf. Table 3.2)');
log();
log('| Nodes | Constraints | Cutting across | Delaunay A | Delaunay B | Delaunay C | Greedy A | Greedy B | Greedy C |');
log('|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
const configs: [number, number[]][] = [[20, [0, 4, 10]], [50, [0, 4, 10, 28]], [200, [0, 19, 38]]];
for (const [n, ms] of configs) {
  for (const m of ms) {
    const r = { dA: [] as number[], dB: [] as number[], dC: [] as number[], gA: [] as number[], gB: [] as number[], gC: [] as number[] };
    let placed = 0, cutting = 0;
    for (let s = 1; s <= SEEDS; s++) {
      const pts = points(n, n * 100 + s);
      const cons = constraints(pts, m, s);
      placed += cons.length;
      const dt = new Set(delaunayDivideAndConquer(pts).edges.map(([a, b]) => `${a},${b}`));
      cutting += cons.filter(([a, b]) => !dt.has(`${a},${b}`)).length;
      r.dA.push(spanningRatio1998(pts, cons, 'delaunay', true).ratio);
      r.dB.push(spanningRatio1998(pts, cons, 'delaunay', false).ratio);
      r.dC.push(correct(pts, cons, 'delaunay'));
      r.gA.push(spanningRatio1998(pts, cons, 'greedy', true).ratio);
      r.gB.push(spanningRatio1998(pts, cons, 'greedy', false).ratio);
      r.gC.push(correct(pts, cons, 'greedy'));
    }
    const mm = (placed / SEEDS).toFixed(placed % SEEDS ? 1 : 0);
    const cut = placed ? `${Math.round((100 * cutting) / placed)}%` : '–';
    log(`| ${n} | ${mm} | ${cut} | ${fmt(mean(r.dA))} | ${fmt(mean(r.dB))} | ${fmt(mean(r.dC))} | ${fmt(mean(r.gA))} | ${fmt(mean(r.gB))} | ${fmt(mean(r.gC))} |`);
  }
}
log();

// Constraints drawn along existing Delaunay edges: no re-triangulation, so the ID bug cannot trigger.
log('## Constraints along existing Delaunay edges (Delaunay only)');
log();
log('| Nodes | Constraints | Delaunay A | Delaunay B | Delaunay C |');
log('|---:|---:|---:|---:|---:|');
for (const [n, ms] of [[20, [0, 4, 10]], [50, [0, 4, 10, 28]]] as [number, number[]][]) {
  for (const m of ms) {
    const r = { A: [] as number[], B: [] as number[], C: [] as number[] };
    for (let s = 1; s <= SEEDS; s++) {
      const pts = points(n, n * 100 + s);
      const cons = constraints(pts, m, s, true);
      r.A.push(spanningRatio1998(pts, cons, 'delaunay', true).ratio);
      r.B.push(spanningRatio1998(pts, cons, 'delaunay', false).ratio);
      r.C.push(correct(pts, cons, 'delaunay'));
    }
    log(`| ${n} | ${m} | ${fmt(mean(r.A))} | ${fmt(mean(r.B))} | ${fmt(mean(r.C))} |`);
  }
}
log();

writeFileSync(new URL('./RESULTS.md', import.meta.url), lines.join('\n') + '\n');
