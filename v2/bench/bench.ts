/**
 * Compare the triangulation methods: running time, and the dilation (stretch
 * factor) of the result – the measure v1's Shortest Path mode explored one pair
 * at a time.  Run with:  npm run bench
 */
import { buildGraph, graphDilation } from '../src/analysis/paths.ts';
import { predicateStats, resetPredicateStats } from '../src/geometry/predicates.ts';
import type { Point, Triangulation } from '../src/geometry/types.ts';
import { delaunayBowyerWatson } from '../src/triangulation/delaunay-bowyer-watson.ts';
import { delaunayDivideAndConquer } from '../src/triangulation/delaunay-divide-conquer.ts';
import { greedyTriangulation } from '../src/triangulation/greedy.ts';
import { randomPoints } from '../test/helpers.ts';

function time<T>(f: () => T): [T, number] {
  const t0 = performance.now();
  const r = f();
  return [r, performance.now() - t0];
}

console.log('Running time (ms), uniform random points');
console.log('      n   Bowyer–Watson   divide & conquer   exact fallbacks (D&C)');
for (const n of [100, 1000, 5000, 20000, 100000]) {
  const pts = randomPoints(n, n);
  const bw = n <= 5000 ? time(() => delaunayBowyerWatson(pts))[1].toFixed(1) : '—';
  resetPredicateStats();
  const dc = time(() => delaunayDivideAndConquer(pts))[1].toFixed(1);
  const exact = predicateStats.orientExact + predicateStats.inCircleExact;
  console.log(`${String(n).padStart(7)}   ${bw.padStart(13)}   ${dc.padStart(16)}   ${String(exact).padStart(21)}`);
}

console.log('\nDilation over all pairs (mean of 5 random sets of 150 points)');
const methods: [string, (p: Point[]) => Triangulation][] = [
  ['Delaunay', delaunayDivideAndConquer],
  ['Greedy', greedyTriangulation],
];
for (const [name, f] of methods) {
  let max = 0, mean = 0, len = 0;
  for (let seed = 1; seed <= 5; seed++) {
    const pts = randomPoints(150, seed);
    const t = f(pts);
    const d = graphDilation(buildGraph(pts, t.edges));
    max += d.max / 5;
    mean += d.mean / 5;
    len += t.edges.reduce((s, [a, b]) => s + Math.hypot(pts[a]!.x - pts[b]!.x, pts[a]!.y - pts[b]!.y), 0) / 5;
  }
  console.log(`  ${name.padEnd(9)} max ${max.toFixed(3)}   mean ${mean.toFixed(3)}   total edge length ${len.toFixed(0)}`);
}
