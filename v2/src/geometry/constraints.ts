import { canonicalEdges, InvalidInputError } from './points.ts';
import { orient, strictlyBetween } from './predicates.ts';
import { edgesConflict } from './segments.ts';
import type { Edge, Point } from './types.ts';

/** Map each point index to the index of the first point with the same coordinates. */
export function canonicalIndexMap(points: readonly Point[]): number[] {
  const first = new Map<string, number>();
  return points.map((p, i) => {
    const key = `${p.x},${p.y}`;
    const f = first.get(key);
    if (f === undefined) {
      first.set(key, i);
      return i;
    }
    return f;
  });
}

export class CrossingConstraintsError extends InvalidInputError {
  override name = 'CrossingConstraintsError';
  readonly first: Edge;
  readonly second: Edge;
  constructor(first: Edge, second: Edge) {
    super(`constraints ${first[0]}–${first[1]} and ${second[0]}–${second[1]} cross`);
    this.first = first;
    this.second = second;
  }
}

/**
 * Prepare constrained edges for a point set:
 *  - endpoints are mapped to the first copy of duplicated points;
 *  - zero-length constraints are dropped;
 *  - a constraint passing exactly through other points is split there;
 *  - constraints that cross or overlap are rejected with CrossingConstraintsError.
 * Returns canonical edges (i < j) whose interiors contain no points.
 */
export function prepareConstraints(points: readonly Point[], constraints: readonly (readonly [number, number])[]): Edge[] {
  const canon = canonicalIndexMap(points);
  const vertices = [...new Set(canon)];
  const pieces: [number, number][] = [];
  for (const [i, j] of constraints) {
    if (points[i] === undefined || points[j] === undefined) {
      throw new InvalidInputError(`constraint ${i}–${j} refers to a missing point`);
    }
    const a = canon[i]!, b = canon[j]!;
    if (a === b) continue;
    const pa = points[a]!, pb = points[b]!;
    const inner = vertices.filter((v) => v !== a && v !== b && orient(pa, pb, points[v]!) === 0 && strictlyBetween(pa, pb, points[v]!));
    // Order the interior points along the segment (coordinate comparison is exact).
    const key = pa.x !== pb.x ? (v: number) => points[v]!.x : (v: number) => points[v]!.y;
    const dir = pa.x !== pb.x ? Math.sign(pb.x - pa.x) : Math.sign(pb.y - pa.y);
    inner.sort((u, v) => dir * (key(u) - key(v)));
    const chain = [a, ...inner, b];
    for (let k = 1; k < chain.length; k++) pieces.push([chain[k - 1]!, chain[k]!]);
  }
  const edges = canonicalEdges(pieces);
  for (let x = 0; x < edges.length; x++) {
    for (let y = x + 1; y < edges.length; y++) {
      const [a, b] = edges[x]!, [c, d] = edges[y]!;
      if (edgesConflict(points, a, b, c, d)) throw new CrossingConstraintsError(edges[x]!, edges[y]!);
    }
  }
  return edges;
}
