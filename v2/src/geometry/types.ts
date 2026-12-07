/** A point in the plane. Mathematical convention: y axis points up. */
export interface Point {
  readonly x: number;
  readonly y: number;
}

/** An undirected edge between two point indices, stored with i < j. */
export type Edge = readonly [number, number];

/** A triangle as three point indices in counter-clockwise order. */
export type Triangle = readonly [number, number, number];

/**
 * Result of every triangulation algorithm.
 * All indices refer to the caller's original point array.
 */
export interface Triangulation {
  /** Undirected edges, each with i < j, sorted, no duplicates. */
  readonly edges: Edge[];
  /** Counter-clockwise triangles. Empty if the input is degenerate (e.g. all collinear). */
  readonly triangles: Triangle[];
  /** Indices of input points that were exact duplicates of an earlier point and were ignored. */
  readonly duplicates: number[];
}
