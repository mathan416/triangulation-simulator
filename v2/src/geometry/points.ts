import { compareXY, samePoint } from './predicates.ts';
import type { Edge, Point, Triangle } from './types.ts';

export class InvalidInputError extends Error {
  override name = 'InvalidInputError';
}

export function assertFinitePoints(points: readonly Point[]): void {
  points.forEach((p, i) => {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) {
      throw new InvalidInputError(`point ${i} has a non-finite coordinate (${p.x}, ${p.y})`);
    }
  });
}

export interface PreparedPoints {
  /** Indices (into the original array) of the distinct points, in original order. */
  readonly unique: number[];
  /** Indices of points that duplicate an earlier point. */
  readonly duplicates: number[];
}

/**
 * Validate coordinates and drop exact duplicates, keeping the first occurrence.
 * (v1's CNodeArray::RemoveDuplicates deleted the wrong elements when a point had
 * three or more copies, and the view never checked for duplicates at all.)
 */
export function preparePoints(points: readonly Point[]): PreparedPoints {
  assertFinitePoints(points);
  const order = points.map((_, i) => i).sort((i, j) => compareXY(points[i]!, points[j]!) || i - j);
  const isDuplicate = new Array<boolean>(points.length).fill(false);
  for (let k = 1; k < order.length; k++) {
    if (samePoint(points[order[k]!]!, points[order[k - 1]!]!)) isDuplicate[order[k]!] = true;
  }
  const unique: number[] = [];
  const duplicates: number[] = [];
  points.forEach((_, i) => (isDuplicate[i] ? duplicates : unique).push(i));
  return { unique, duplicates };
}

export function normalizeEdge(i: number, j: number): Edge {
  return i < j ? [i, j] : [j, i];
}

/** Sort edges and remove duplicates (each edge normalised to i < j first). */
export function canonicalEdges(edges: Iterable<readonly [number, number]>): Edge[] {
  const seen = new Set<string>();
  const out: Edge[] = [];
  for (const [a, b] of edges) {
    const e = normalizeEdge(a, b);
    const key = `${e[0]},${e[1]}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push(e);
    }
  }
  return out.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
}

/** All edges of a set of triangles, canonicalised. */
export function edgesOfTriangles(triangles: readonly Triangle[]): Edge[] {
  const raw: [number, number][] = [];
  for (const [a, b, c] of triangles) raw.push([a, b], [b, c], [c, a]);
  return canonicalEdges(raw);
}

/** Rotate a triangle so its smallest index comes first (orientation preserved), then sort. */
export function canonicalTriangles(triangles: Iterable<Triangle>): Triangle[] {
  const out: Triangle[] = [];
  for (const [a, b, c] of triangles) {
    if (a < b && a < c) out.push([a, b, c]);
    else if (b < a && b < c) out.push([b, c, a]);
    else out.push([c, a, b]);
  }
  return out.sort((p, q) => p[0] - q[0] || p[1] - q[1] || p[2] - q[2]);
}

export function euclidean(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
