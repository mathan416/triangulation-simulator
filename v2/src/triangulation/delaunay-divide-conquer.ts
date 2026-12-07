/**
 * Delaunay triangulation by divide and conquer (Guibas & Stolfi, 1985),
 * using the quad-edge data structure.
 *
 * Sort the points by (x, y); recursively triangulate the left and right halves;
 * merge them by finding the lower common tangent and "zipping" upwards, adding
 * one cross edge per step and deleting edges of either half that fail the
 * in-circle test. O(n log n).
 */

import { canonicalEdges, canonicalTriangles, preparePoints } from '../geometry/points.ts';
import { compareXY, inCircle, orient } from '../geometry/predicates.ts';
import type { Point, Triangle, Triangulation } from '../geometry/types.ts';

// ---------------------------------------------------------------------------
// Quad-edge structure. Each undirected edge is four directed QuarterEdges:
// e (primal), e.rot (dual), e.sym (reverse primal), e.rot.sym (reverse dual).
// ---------------------------------------------------------------------------

class QuarterEdge {
  /** Origin vertex (index into the sorted point array); unused (-1) for dual edges. */
  org = -1;
  /** Next edge counter-clockwise around the same origin. */
  onext!: QuarterEdge;
  rot!: QuarterEdge;
  /** Shared by the four quarter-edges of one edge. */
  quad!: { deleted: boolean };

  get sym(): QuarterEdge { return this.rot.rot; }
  get invRot(): QuarterEdge { return this.rot.rot.rot; }
  get dest(): number { return this.sym.org; }
  get oprev(): QuarterEdge { return this.rot.onext.rot; }
  get lnext(): QuarterEdge { return this.invRot.onext.rot; }
  get rprev(): QuarterEdge { return this.sym.onext; }
}

class Mesh {
  readonly edges: QuarterEdge[] = [];
  onAdd: ((a: number, b: number) => void) | null = null;
  onDelete: ((a: number, b: number) => void) | null = null;

  makeEdge(org: number, dest: number): QuarterEdge {
    const q = [new QuarterEdge(), new QuarterEdge(), new QuarterEdge(), new QuarterEdge()] as const;
    const quad = { deleted: false };
    for (let i = 0; i < 4; i++) {
      q[i]!.rot = q[(i + 1) % 4]!;
      q[i]!.quad = quad;
    }
    q[0].onext = q[0];
    q[1].onext = q[3];
    q[2].onext = q[2];
    q[3].onext = q[1];
    q[0].org = org;
    q[2].org = dest;
    this.edges.push(q[0]);
    this.onAdd?.(org, dest);
    return q[0];
  }

  /** The fundamental quad-edge operator: exchanges the onext rings of a and b. */
  splice(a: QuarterEdge, b: QuarterEdge): void {
    const alpha = a.onext.rot;
    const beta = b.onext.rot;
    [a.onext, b.onext] = [b.onext, a.onext];
    [alpha.onext, beta.onext] = [beta.onext, alpha.onext];
  }

  /** New edge from a.dest to b.org, with a, the new edge and b sharing a left face. */
  connect(a: QuarterEdge, b: QuarterEdge): QuarterEdge {
    const e = this.makeEdge(a.dest, b.org);
    this.splice(e, a.lnext);
    this.splice(e.sym, b);
    return e;
  }

  deleteEdge(e: QuarterEdge): void {
    this.splice(e, e.oprev);
    this.splice(e.sym, e.sym.oprev);
    e.quad.deleted = true;
    this.onDelete?.(e.org, e.dest);
  }
}

export interface DivideAndConquerObserver {
  /** About to merge the triangulations of `left` and `right` (point indices, each sorted by x). */
  onMergeStart?(left: readonly number[], right: readonly number[]): void;
  /** An edge was created. `stage`: in a 2–3 point base case, the lower tangent, or while zipping. */
  onAddEdge?(a: number, b: number, stage: 'base' | 'tangent' | 'merge'): void;
  /** An edge of one half was deleted during a merge (it failed the in-circle test). */
  onDeleteEdge?(a: number, b: number): void;
  onMergeEnd?(points: readonly number[]): void;
}

export function delaunayDivideAndConquer(points: readonly Point[], observer?: DivideAndConquerObserver): Triangulation {
  const { unique, duplicates } = preparePoints(points);
  const ids = [...unique].sort((i, j) => compareXY(points[i]!, points[j]!));
  const P = (k: number) => points[ids[k]!]!;
  const n = ids.length;
  if (n < 2) return { edges: [], triangles: [], duplicates };

  const mesh = new Mesh();
  let stage: 'base' | 'tangent' | 'merge' = 'base';
  if (observer) {
    mesh.onAdd = (a, b) => observer.onAddEdge?.(ids[a]!, ids[b]!, stage);
    mesh.onDelete = (a, b) => observer.onDeleteEdge?.(ids[a]!, ids[b]!);
  }
  const range = (lo: number, hi: number) => ids.slice(lo, hi);
  const ccw = (a: number, b: number, c: number) => orient(P(a), P(b), P(c)) > 0;
  const rightOf = (x: number, e: QuarterEdge) => ccw(x, e.dest, e.org);
  const leftOf = (x: number, e: QuarterEdge) => ccw(x, e.org, e.dest);
  const inside = (a: number, b: number, c: number, d: number) => inCircle(P(a), P(b), P(c), P(d)) > 0;

  /** Triangulate sorted points [lo, hi). Returns [ccw hull edge out of leftmost, cw hull edge out of rightmost]. */
  const build = (lo: number, hi: number): [QuarterEdge, QuarterEdge] => {
    const count = hi - lo;
    stage = 'base';
    if (count === 2) {
      const a = mesh.makeEdge(lo, lo + 1);
      return [a, a.sym];
    }
    if (count === 3) {
      const a = mesh.makeEdge(lo, lo + 1);
      const b = mesh.makeEdge(lo + 1, lo + 2);
      mesh.splice(a.sym, b);
      if (ccw(lo, lo + 1, lo + 2)) {
        mesh.connect(b, a);
        return [a, b.sym];
      }
      if (ccw(lo, lo + 2, lo + 1)) {
        const c = mesh.connect(b, a);
        return [c.sym, c];
      }
      return [a, b.sym]; // collinear
    }

    const mid = lo + Math.floor(count / 2);
    let [ldo, ldi] = build(lo, mid);
    let [rdi, rdo] = build(mid, hi);
    observer?.onMergeStart?.(range(lo, mid), range(mid, hi));
    stage = 'tangent';

    // Lower common tangent of the two halves.
    for (;;) {
      if (leftOf(rdi.org, ldi)) ldi = ldi.lnext;
      else if (rightOf(ldi.org, rdi)) rdi = rdi.rprev;
      else break;
    }

    let basel = mesh.connect(rdi.sym, ldi);
    stage = 'merge';
    if (ldi.org === ldo.org) ldo = basel.sym;
    if (rdi.org === rdo.org) rdo = basel;

    const valid = (e: QuarterEdge) => rightOf(e.dest, basel);

    // Zip upwards.
    for (;;) {
      let lcand = basel.sym.onext;
      if (valid(lcand)) {
        while (inside(basel.dest, basel.org, lcand.dest, lcand.onext.dest)) {
          const t = lcand.onext;
          mesh.deleteEdge(lcand);
          lcand = t;
        }
      }
      let rcand = basel.oprev;
      if (valid(rcand)) {
        while (inside(basel.dest, basel.org, rcand.dest, rcand.oprev.dest)) {
          const t = rcand.oprev;
          mesh.deleteEdge(rcand);
          rcand = t;
        }
      }
      const lValid = valid(lcand), rValid = valid(rcand);
      if (!lValid && !rValid) break; // basel is the upper common tangent
      if (!lValid || (rValid && inside(lcand.dest, lcand.org, rcand.org, rcand.dest))) {
        basel = mesh.connect(rcand, basel.sym);
      } else {
        basel = mesh.connect(basel.sym, lcand.sym);
      }
    }
    observer?.onMergeEnd?.(range(lo, hi));
    return [ldo, rdo];
  };

  build(0, n);

  const live = mesh.edges.filter((e) => !e.quad.deleted);
  const edges = canonicalEdges(live.map((e): [number, number] => [ids[e.org]!, ids[e.dest]!]));

  // Triangles: faces bounded by exactly three edges that turn left.
  const triangles: Triangle[] = [];
  for (const e0 of live) {
    for (const e of [e0, e0.sym]) {
      const f = e.lnext, g = f.lnext;
      if (g.lnext === e && e.org < f.org && e.org < g.org && ccw(e.org, f.org, g.org)) {
        triangles.push([ids[e.org]!, ids[f.org]!, ids[g.org]!]);
      }
    }
  }
  return { edges, triangles: canonicalTriangles(triangles), duplicates };
}
