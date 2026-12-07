/**
 * The 1998 algorithms, bugs included: a copy of the faithful port in
 * v1/port/triang1998.ts (itself ported from v1/source/TriangDoc.cpp, 31 March 1998),
 * with an adapter at the end so v3 can run them as triangulation methods.
 *
 * A faithful TypeScript port of the triangulation and spanning-ratio code of
 * Triangulation Simulator 1.0.
 *
 * The goal is to reproduce what the 1998 program computed, bugs included, so its
 * results can be compared with a corrected computation. Each function names the
 * C++ method it ports. Faithfulness details:
 *  - coordinates are ints (CPoint) and int arithmetic wraps at 32 bits (Math.imul, |0);
 *  - integer division truncates toward zero, as in C;
 *  - node equality compares points only (CNode::operator==);
 *  - CNodeArray::Add stamps the node with its position in that array; CLink::Add keeps it;
 *  - edge weights and path lengths are single-precision floats (Math.fround);
 *  - the CCircle object is reused across iterations (stale centre for collinear triples).
 *
 * One switch, `useNodeIds`, controls how FindShortestPaths maps an edge to matrix rows:
 * true = the 1998 behaviour (CNode::GetNodeId), false = the node's real index in the
 * document (looked up by coordinates). Everything else is identical, which isolates
 * the node-ID bug in the constrained algorithms.
 */

export interface Node { readonly x: number; readonly y: number; readonly id: number }
export interface Link { readonly a: Node; readonly b: Node; readonly weight: number }

const f = Math.fround;
const eq = (p: Node, q: Node) => p.x === q.x && p.y === q.y; // CNode::operator==

/** CNodeArray::Add: the stored copy gets the array's current size as its ID. */
function add(arr: Node[], n: Node): void {
  arr.push({ x: n.x, y: n.y, id: arr.length });
}

/** CNode::Distance (float). */
export function distance(p: Node, q: Node): number {
  const dx = f(q.x - p.x), dy = f(q.y - p.y);
  return f(Math.sqrt(f(f(dx * dx) + f(dy * dy))));
}

/** CNode::DistanceSq (float). */
function distanceSq(p: Node, q: Node): number {
  const dx = f(q.x - p.x), dy = f(q.y - p.y);
  return f(f(dx * dx) + f(dy * dy));
}

/** CLink with two nodes: CLink::Add keeps the nodes' IDs; weight = Distance. */
function link(a: Node, b: Node): Link {
  return { a, b, weight: distance(a, b) };
}

/** CTriangDoc::Area2 (int, wrapping). */
function area2(a: Node, b: Node, c: Node): number {
  let r = Math.imul(a.x, b.y);
  r = (r - Math.imul(a.y, b.x)) | 0;
  r = (r + Math.imul(a.y, c.x)) | 0;
  r = (r - Math.imul(a.x, c.y)) | 0;
  r = (r + Math.imul(b.x, c.y)) | 0;
  r = (r - Math.imul(c.x, b.y)) | 0;
  return r;
}

const collinear = (a: Node, b: Node, c: Node) => area2(a, b, c) === 0;
const left = (a: Node, b: Node, c: Node) => area2(a, b, c) > 0;
const xor = (x: boolean, y: boolean) => !x !== !y;

/** CTriangDoc::Between (O'Rourke, modified to return false when any two points coincide). */
function between(a: Node, b: Node, c: Node): boolean {
  if (!collinear(a, b, c)) return false;
  if (eq(a, b) || eq(b, c) || eq(a, c)) return false;
  if (a.x !== b.x) return (a.x <= c.x && c.x <= b.x) || (a.x >= c.x && c.x >= b.x);
  return (a.y <= c.y && c.y <= b.y) || (a.y >= c.y && c.y >= b.y);
}

function intersectProp(a: Node, b: Node, c: Node, d: Node): boolean {
  if (collinear(a, b, c) || collinear(a, b, d) || collinear(c, d, a) || collinear(c, d, b)) return false;
  return xor(left(a, b, c), left(a, b, d)) && xor(left(c, d, a), left(c, d, b));
}

/** CTriangDoc::Intersect: proper or improper intersection. */
export function intersect(a: Node, b: Node, c: Node, d: Node): boolean {
  if (intersectProp(a, b, c, d)) return true;
  return between(a, b, c) || between(a, b, d) || between(c, d, a) || between(c, d, b);
}

/** CCircle, with CircumCircle exactly as written (int maths, truncation, stale centre). */
class Circle {
  cx = 0;
  cy = 0;
  rad = 0;
  circumCircle(a: Node, b: Node, c: Node): void {
    // CVector::CrossProduct(a, b, c)
    const u1 = (b.x - a.x) | 0, v1 = (b.y - a.y) | 0, u2 = (c.x - a.x) | 0, v2 = (c.y - a.y) | 0;
    const cp = (Math.imul(u1, v2) - Math.imul(v1, u2)) | 0;
    if (cp !== 0) {
      const p1 = (Math.imul(a.x, a.x) + Math.imul(a.y, a.y)) | 0;
      const p2 = (Math.imul(b.x, b.x) + Math.imul(b.y, b.y)) | 0;
      const p3 = (Math.imul(c.x, c.x) + Math.imul(c.y, c.y)) | 0;
      let num = (((Math.imul(p1, (b.y - c.y) | 0) + Math.imul(p2, (c.y - a.y) | 0)) | 0) + Math.imul(p3, (a.y - b.y) | 0)) | 0;
      const den = Math.imul(2, cp);
      this.cx = Math.trunc(num / den) | 0;
      num = (((Math.imul(p1, (c.x - b.x) | 0) + Math.imul(p2, (a.x - c.x) | 0)) | 0) + Math.imul(p3, (b.x - a.x) | 0)) | 0;
      this.cy = Math.trunc(num / den) | 0;
    }
    this.rad = distance({ x: this.cx, y: this.cy, id: 0 }, a);
  }
  inside(n: Node): boolean {
    return distanceSq({ x: this.cx, y: this.cy, id: 0 }, n) < this.rad * this.rad;
  }
}

export class Doc1998 {
  readonly nodes: Node[] = [];
  readonly constraints: Link[] = [];
  edges: Link[] = [];

  /** Plot points with the left button: m_CTDNodes.Add (IDs 0..n-1). */
  constructor(points: readonly { x: number; y: number }[]) {
    for (const p of points) add(this.nodes, { x: p.x, y: p.y, id: 0 });
  }

  /**
   * A constrained edge drawn with the right button between two plotted points.
   * Both endpoints are fresh CNodes from NewNode(), whose ID is 0.
   */
  addConstraint(i: number, j: number): void {
    const a = this.nodes[i]!, b = this.nodes[j]!;
    this.constraints.push(link({ x: a.x, y: a.y, id: 0 }, { x: b.x, y: b.y, id: 0 }));
  }

  // ------------------------------------------------------------------ Delaunay

  /** CTriangDoc::DelaunayTriangulation: O(n⁴), three links per empty-circle triple. */
  delaunay(points: readonly Node[]): void {
    const n = points.length;
    const c = new Circle();
    for (let i = 0; i < n - 2; i++) {
      for (let j = i + 1; j < n - 1; j++) {
        for (let k = j + 1; k < n; k++) {
          c.circumCircle(points[i]!, points[j]!, points[k]!);
          let free = true;
          for (let l = 0; l < n; l++) {
            if (l !== i && l !== j && l !== k && c.inside(points[l]!)) {
              free = false;
              break;
            }
          }
          if (free) {
            this.edges.push(link(points[i]!, points[j]!), link(points[j]!, points[k]!), link(points[i]!, points[k]!));
          }
        }
      }
    }
  }

  /** CTriangDoc::DelaunayTriangulationConstrained. */
  delaunayConstrained(): void {
    this.delaunay(this.nodes);
    this.cleanUpEdges();
    this.insertConstraints((side) => this.delaunay(side));
  }

  // ------------------------------------------------------------------ Greedy

  /** CTriangDoc::CompleteGraph: appends every pair (j from n−1 down to i). */
  completeGraph(points: readonly Node[]): void {
    const n = points.length;
    for (let i = 0; i < n; i++) {
      for (let j = n - 1; j >= i; j--) {
        if (distance(points[i]!, points[j]!) !== 0) this.edges.push(link(points[i]!, points[j]!));
      }
    }
  }

  /** CTriangDoc::GreedyTriangulation: sorts ALL current edges, then drops each that crosses an earlier one. */
  greedy(): void {
    // Quicksort by weight (random pivot in 1998; ties are broken by position here).
    const E = this.edges.map((e, k) => [e, k] as const).sort((p, q) => p[0].weight - q[0].weight || p[1] - q[1]).map((p) => p[0]);
    let n = E.length;
    for (let i = 0; i < n; i++) {
      for (let j = i; j >= 0; j--) {
        if (i < 0) break; // (the C++ would read before the array; never reached in practice)
        const ei = E[i]!, ej = E[j]!;
        if (intersect(ei.a, ei.b, ej.a, ej.b)) {
          E.splice(i, 1);
          n = E.length;
          i--;
        }
      }
    }
    this.edges = E;
  }

  /** CTriangDoc::GreedyTriangulationConstrained. */
  greedyConstrained(): void {
    this.completeGraph(this.nodes);
    this.greedy();
    this.cleanUpEdges();
    this.insertConstraints((side) => {
      this.completeGraph(side);
      this.greedy();
    });
  }

  // ------------------------------------------------------------------ shared constrained step

  /**
   * The per-constraint step shared by the constrained algorithms: remove edges that
   * cross the constraint, collect their endpoints into `upper`/`lower` (CNodeArray::Add
   * re-stamps their IDs 0, 1, 2…), add the constraint, and re-triangulate each side.
   */
  private insertConstraints(retriangulate: (side: Node[]) => void): void {
    for (const c of this.constraints) {
      if (this.constrainedExistsInEdges(c)) continue;
      const upper: Node[] = [], lower: Node[] = [];
      for (let i = 0; i <= this.edges.length - 1; i++) {
        const e = this.edges[i]!;
        if (intersect(c.a, c.b, e.a, e.b)) {
          if (left(c.a, c.b, e.a)) {
            add(upper, e.a);
            add(lower, e.b);
          } else if (left(c.a, c.b, e.b)) {
            add(upper, e.b);
            add(lower, e.a);
          }
          this.edges.splice(i, 1);
          i--;
        }
      }
      add(upper, c.a); add(upper, c.b);
      add(lower, c.a); add(lower, c.b);
      cleanUpNodes(upper);
      cleanUpNodes(lower);
      this.edges.push(c);
      if (upper.length >= 2) retriangulate(upper);
      if (lower.length >= 2) retriangulate(lower);
    }
  }

  /** CTriangDoc::ConstrainedExistsInEdges. */
  private constrainedExistsInEdges(c: Link): boolean {
    return this.edges.some((e) => (eq(e.a, c.a) || eq(e.a, c.b)) && (eq(e.b, c.b) || eq(e.b, c.a)));
  }

  /** CTriangDoc::FindEdgeLinks. */
  private findEdgeLinks(a: Node, b: Node): number {
    return this.edges.filter((e) => (eq(e.a, a) && eq(e.b, b)) || (eq(e.a, b) && eq(e.b, a))).length;
  }

  /**
   * CTriangDoc::CleanUpEdges, as written: for an edge with `number` copies it removes
   * the edge at position i `number − 1` times (whatever has shifted into that slot).
   */
  cleanUpEdges(): void {
    const E = this.edges;
    for (let i = 0; i < E.length; i++) {
      let number = this.findEdgeLinks(E[i]!.a, E[i]!.b);
      while (number !== 1 && i < E.length) {
        let removed = false;
        for (let j = 0; j <= E.length - 1; j++) {
          const t1 = E[j]!.a, t2 = E[j]!.b;
          if ((eq(t1, E[i]!.a) && eq(t2, E[j]!.b)) || (eq(t1, E[j]!.b) && eq(t2, E[i]!.a))) {
            E.splice(i, 1);
            number--;
            removed = true;
            break;
          }
        }
        if (!removed) break;
      }
    }
  }

  // ------------------------------------------------------------------ paths and spanning ratio

  /** CTriangDoc::VisibilityGraph: appends the complete graph, then removes edges crossing a constraint. */
  visibilityGraph(): void {
    this.completeGraph(this.nodes);
    for (const c of this.constraints) {
      for (let i = 0; i <= this.edges.length - 1; i++) {
        const e = this.edges[i]!;
        if (intersect(c.a, c.b, e.a, e.b)) {
          this.edges.splice(i, 1);
          i--;
        }
      }
    }
  }

  /** CTriangDoc::FindShortestPaths: Floyd–Warshall on a float matrix, 32768 = no edge. */
  findShortestPaths(useNodeIds: boolean): Float32Array[] {
    const n = this.nodes.length;
    const cost = Array.from({ length: n }, () => new Float32Array(n));
    const index = new Map(this.nodes.map((p, i) => [`${p.x},${p.y}`, i]));
    const row = (p: Node) => (useNodeIds ? p.id : index.get(`${p.x},${p.y}`)!);
    for (const e of this.edges) {
      const j = row(e.a), k = row(e.b);
      if (j >= n || k >= n) continue; // (out-of-range writes in C++; cannot happen: local IDs are smaller)
      cost[j]![k] = e.weight;
      cost[k]![j] = e.weight;
    }
    const S = cost.map((r) => r.map((w) => (w === 0 ? 32768 : w)));
    for (let i = 0; i < n; i++) S[i]![i] = 0;
    for (let k = 0; k < n; k++) {
      const Sk = S[k]!;
      for (let i = 0; i < n; i++) {
        const Si = S[i]!, sik = Si[k]!;
        for (let j = 0; j < n; j++) {
          const v = f(sik + Sk[j]!);
          if (v < Si[j]!) Si[j] = v;
        }
      }
    }
    return S;
  }

  /**
   * CTriangDoc::SpanningRatio: shortest paths in the triangulation (unreachable → 0),
   * then in the visibility graph built on top of the same edge array, and the largest
   * ratio. Note: this leaves the visibility graph in `edges`, as the 1998 program did.
   */
  spanningRatio(useNodeIds: boolean): number {
    const tri = this.findShortestPaths(useNodeIds).map((r) => r.map((v) => (v === 32768 ? 0 : v)));
    this.visibilityGraph();
    const vis = this.findShortestPaths(useNodeIds);
    let max = 0;
    const n = this.nodes.length;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const t = f(tri[i]![j]! / vis[i]![j]!);
        if (t >= max) max = t;
      }
    }
    return max;
  }
}

/** CNodeArray::CleanUpNodes, as written (removes the wrong nodes when a point has ≥ 3 copies). */
export function cleanUpNodes(arr: Node[]): void {
  for (let i = 0; i < arr.length; i++) {
    let number = arr.filter((p) => eq(p, arr[i]!)).length;
    while (number >= 2 && i < arr.length) {
      let removed = false;
      for (let j = 0; j <= arr.length - 1; j++) {
        if (eq(arr[i]!, arr[j]!)) {
          arr.splice(j, 1);
          number--;
          removed = true;
          break;
        }
      }
      if (!removed) break;
    }
  }
}

/** Run one 1998 method on a point set and return its spanning ratio, with or without the node-ID bug. */
export function spanningRatio1998(
  points: readonly { x: number; y: number }[],
  constraints: readonly (readonly [number, number])[],
  method: 'delaunay' | 'greedy',
  useNodeIds: boolean,
): { ratio: number; edges: number } {
  const doc = new Doc1998(points);
  for (const [i, j] of constraints) doc.addConstraint(i, j);
  if (method === 'delaunay') {
    if (constraints.length) doc.delaunayConstrained();
    else {
      doc.delaunay(doc.nodes);
      doc.cleanUpEdges();
    }
  } else if (constraints.length) doc.greedyConstrained();
  else {
    doc.completeGraph(doc.nodes);
    doc.greedy();
  }
  const edges = doc.edges.length;
  return { ratio: doc.spanningRatio(useNodeIds), edges };
}


// ---------------------------------------------------------------------------
// Adapter for v3
// ---------------------------------------------------------------------------

export type Legacy1998Method = 'delaunay' | 'greedy' | 'cdt' | 'greedy-constrained';

export interface Legacy1998Result {
  /** Edges as indices into the caller's points (canonical: i < j, sorted, unique). */
  readonly edges: [number, number][];
  /** The spanning ratio as the 1998 program computed it, or null if skipped (too many points). */
  readonly reportedRatio: number | null;
}

/**
 * Run a 1998 method on the caller's points. Coordinates are rounded to integers, as
 * the 1998 program's CPoint stored them; edges are mapped back to the first point at
 * each rounded position. `reportRatioUpTo` limits the O(n³) 1998 spanning-ratio run.
 */
export function triangulate1998(
  points: readonly { x: number; y: number }[],
  constraints: readonly (readonly [number, number])[],
  method: Legacy1998Method,
  reportRatioUpTo = 150,
): Legacy1998Result {
  const rounded = points.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) }));
  const index = new Map<string, number>();
  rounded.forEach((p, i) => { if (!index.has(`${p.x},${p.y}`)) index.set(`${p.x},${p.y}`, i); });
  const unique = [...index.values()];
  const local = new Map(unique.map((g, k) => [g, k]));
  const usePoints = unique.map((g) => rounded[g]!);
  const useConstraints = constrained(method)
    ? constraints.map(([a, b]) => [local.get(index.get(`${rounded[a]!.x},${rounded[a]!.y}`)!)!, local.get(index.get(`${rounded[b]!.x},${rounded[b]!.y}`)!)!] as [number, number]).filter(([a, b]) => a !== b)
    : [];

  const run = () => {
    const doc = new Doc1998(usePoints);
    for (const [i, j] of useConstraints) doc.addConstraint(i, j);
    if (method === 'delaunay' || (method === 'cdt' && !useConstraints.length)) {
      doc.delaunay(doc.nodes);
      doc.cleanUpEdges();
    } else if (method === 'cdt') doc.delaunayConstrained();
    else if (method === 'greedy' || !useConstraints.length) {
      doc.completeGraph(doc.nodes);
      doc.greedy();
    } else doc.greedyConstrained();
    return doc;
  };

  const doc = run();
  const seen = new Set<string>();
  const edges: [number, number][] = [];
  for (const e of doc.edges) {
    const a = index.get(`${e.a.x},${e.a.y}`), b = index.get(`${e.b.x},${e.b.y}`);
    if (a === undefined || b === undefined || a === b) continue;
    const [i, j] = a < b ? [a, b] : [b, a];
    if (!seen.has(`${i},${j}`)) {
      seen.add(`${i},${j}`);
      edges.push([i, j]);
    }
  }
  edges.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const reportedRatio = usePoints.length >= 2 && usePoints.length <= reportRatioUpTo ? doc.spanningRatio(true) : null;
  return { edges, reportedRatio };
}

function constrained(method: Legacy1998Method): boolean {
  return method === 'cdt' || method === 'greedy-constrained';
}
