import type { Triangle } from '../geometry/types.ts';

/**
 * Triangle mesh stored as a map of directed edges: apex(a, b) = c for each
 * counter-clockwise triangle (a, b, c). The triangle across edge ab is the one
 * containing the reverse edge ba, so adjacency, walking and flips are all O(1).
 */
export class TriMesh {
  private readonly apex = new Map<number, number>();
  private readonly around = new Map<number, Set<number>>();
  private readonly n: number;

  /** @param n an upper bound on vertex indices (used to pack edge keys). */
  constructor(n: number) {
    this.n = Math.max(1, n);
  }

  key(a: number, b: number): number {
    return a * this.n + b;
  }
  apexOf(a: number, b: number): number | undefined {
    return this.apex.get(this.key(a, b));
  }
  hasEdge(a: number, b: number): boolean {
    return this.apex.has(this.key(a, b)) || this.apex.has(this.key(b, a));
  }
  neighbours(a: number): Iterable<number> {
    return this.around.get(a) ?? [];
  }

  add(a: number, b: number, c: number): void {
    this.apex.set(this.key(a, b), c);
    this.apex.set(this.key(b, c), a);
    this.apex.set(this.key(c, a), b);
    for (const [x, y] of [[a, b], [b, c], [c, a]] as const) {
      (this.around.get(x) ?? this.around.set(x, new Set()).get(x)!).add(y);
      (this.around.get(y) ?? this.around.set(y, new Set()).get(y)!).add(x);
    }
  }

  remove(a: number, b: number, c: number): void {
    this.apex.delete(this.key(a, b));
    this.apex.delete(this.key(b, c));
    this.apex.delete(this.key(c, a));
    for (const [x, y] of [[a, b], [b, c], [c, a]] as const) {
      if (!this.hasEdge(x, y)) {
        this.around.get(x)?.delete(y);
        this.around.get(y)?.delete(x);
      }
    }
  }

  /**
   * Flip the interior edge ab: triangles (a, b, c) and (b, a, d) become
   * (a, d, c) and (d, b, c). The caller must ensure quadrilateral adbc is convex.
   * Returns the new edge [c, d], or null if ab is not an interior edge.
   */
  flip(a: number, b: number): [number, number] | null {
    const c = this.apexOf(a, b), d = this.apexOf(b, a);
    if (c === undefined || d === undefined) return null;
    this.remove(a, b, c);
    this.remove(b, a, d);
    this.add(a, d, c);
    this.add(d, b, c);
    return [c, d];
  }

  triangles(): Triangle[] {
    const out: Triangle[] = [];
    for (const [k, c] of this.apex) {
      const a = Math.floor(k / this.n), b = k % this.n;
      if (a < b && a < c) out.push([a, b, c]);
    }
    return out;
  }
}
