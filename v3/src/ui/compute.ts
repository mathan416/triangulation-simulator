/**
 * Runs the selected method on the document and, on request, records an
 * animation: a list of frames showing the algorithm's intermediate states.
 */

import { buildGraph, graphDilation, straightReference, type DilationReport, type Graph, type Reference } from '../analysis/paths.ts';
import { visibilityGraph, visibilityReference } from '../analysis/visibility.ts';
import { convexHull } from '../geometry/hull.ts';
import { edgesOfTriangles, euclidean } from '../geometry/points.ts';
import { triangleQuality } from '../analysis/quality.ts';
import { interpolationError, terrainFunction } from '../analysis/terrain.ts';
import { predicateStats, resetPredicateStats } from '../geometry/predicates.ts';
import type { Edge, Point, Triangle } from '../geometry/types.ts';
import { constrainedDelaunay } from '../triangulation/constrained-delaunay.ts';
import { delaunayBowyerWatson } from '../triangulation/delaunay-bowyer-watson.ts';
import { delaunayDivideAndConquer } from '../triangulation/delaunay-divide-conquer.ts';
import { delaunayByFlipping } from '../triangulation/edge-flip.ts';
import { triangulate1998 } from '../triangulation/legacy1998.ts';
import { facesOfPlanarGraph } from '../triangulation/faces.ts';
import { edgesConflict } from '../geometry/segments.ts';
import { earClipping } from '../triangulation/ear-clipping.ts';
import { greedyTriangulation } from '../triangulation/greedy.ts';
import type { DocState, Method } from './model.ts';

export interface ComputeResult {
  readonly edges: Edge[];
  readonly triangles: Triangle[];
  readonly constrainedEdges: Edge[];
  readonly duplicates: number[];
  readonly error: string | null;
  readonly ms: number;
  readonly exactFallbacks: number;
  readonly totalLength: number;
  /** Smallest angle of any triangle, in degrees (Delaunay maximises this). */
  readonly minAngle: number | null;
  readonly graph: Graph;
  /** Reference distances for the spanning ratio (built lazily: the visibility graph costs O(n²·k)). */
  readonly reference: Reference;
  /** Method-specific figures shown under Measurements, e.g. the number of flips. */
  readonly notes: [string, string][];
  /** Not an error, but the result is probably not what the user expects (e.g. empty). */
  readonly warning: string | null;
  /**
   * Share of the convex hull covered by no triangle (1998 methods only; null otherwise).
   * The 1998 program can leave holes: its circle test and edge clean-up drop real edges.
   */
  readonly gaps: number | null;
}

/** Above these sizes a method is too slow to recompute on every mouse move. */
export const LIMITS: Partial<Record<Method, number>> = {
  'delaunay-bw': 4000,
  'delaunay-flip': 5000,
  greedy: 500,
  'greedy-constrained': 500,
  'ear-clipping': 3000,
  'delaunay-1998': 150,
  'greedy-1998': 150,
  'cdt-1998': 150,
  'greedy-constrained-1998': 150,
};

export interface ComputeOptions {
  /** Measure distances in 3D over the terrain (when the document has heights). */
  readonly use3D?: boolean;
  /**
   * What paths along the triangulation are compared with: the visibility graph (the
   * thesis's spanning ratio, the default) or straight lines. Identical without constraints.
   */
  readonly measure?: 'visibility' | 'straight';
}

export function compute(doc: DocState, options: ComputeOptions = {}): ComputeResult {
  const { points, constraints, method } = doc;
  const t0 = performance.now();
  resetPredicateStats();
  let edges: Edge[] = [], triangles: Triangle[] = [], constrainedEdges: Edge[] = [], duplicates: number[] = [];
  let error: string | null = null;
  let gaps: number | null = null;
  const notes: [string, string][] = [];
  const limit = LIMITS[method];
  try {
    if (limit !== undefined && points.length > limit) {
      throw new Error(`${points.length} points is too many for this method here (limit ${limit}).`);
    }
    switch (method) {
      case 'none':
        break;
      case 'delaunay-bw':
        ({ edges, triangles, duplicates } = delaunayBowyerWatson(points));
        break;
      case 'delaunay-dc':
        ({ edges, triangles, duplicates } = delaunayDivideAndConquer(points));
        break;
      case 'delaunay-flip': {
        const r = delaunayByFlipping(points);
        ({ edges, triangles, duplicates } = r);
        notes.push(['Flips', String(r.flips)]);
        break;
      }
      case 'cdt':
        ({ edges, triangles, duplicates, constrainedEdges } = constrainedDelaunay(points, constraints, { insideOnly: doc.insideOnly }));
        break;
      case 'greedy':
        ({ edges, triangles, duplicates } = greedyTriangulation(points));
        break;
      case 'greedy-constrained':
        ({ edges, triangles, duplicates, constrainedEdges } = greedyTriangulation(points, { constraints }));
        break;
      case 'ear-clipping':
        if (points.length >= 3) ({ edges, triangles, duplicates } = earClipping(points));
        break;
      case 'delaunay-1998':
      case 'greedy-1998':
      case 'cdt-1998':
      case 'greedy-constrained-1998': {
        const legacy = triangulate1998(points, constraints, LEGACY[method]);
        edges = legacy.edges;
        triangles = withAccepted(points, facesOfPlanarGraph(points, edges, 3), legacy.acceptedTriangles);
        if (method === 'cdt-1998' || method === 'greedy-constrained-1998') constrainedEdges = constraints.map(([a, b]): Edge => (a < b ? [a, b] : [b, a]));
        gaps = uncoveredShare(points, triangles);
        if (gaps > 0) notes.push(['Area with no triangle', `${gaps < 0.001 ? '<0.1' : (gaps * 100).toFixed(1)}% of the hull`]);
        const crossings = countCrossings(points, edges);
        notes.push(['Crossing edges', crossings ? `${crossings} pair${crossings === 1 ? '' : 's'}` : 'none']);
        notes.push(['Spanning ratio (as the 1998 program reported it)', legacy.reportedRatio === null ? 'over 150 points: skipped' : legacy.reportedRatio.toFixed(5)]);
        break;
      }
    }
  } catch (e) {
    error = friendlyError(e);
  }
  const ms = performance.now() - t0;
  return {
    edges,
    triangles,
    constrainedEdges,
    duplicates,
    error,
    ms,
    exactFallbacks: predicateStats.orientExact + predicateStats.inCircleExact,
    totalLength: edges.reduce((s, [a, b]) => s + euclidean(points[a]!, points[b]!), 0),
    minAngle: triangles.length ? triangleQuality(points, triangles).worst : null,
    graph: buildGraph(points, edges, options.use3D && doc.heights ? doc.heights : undefined),
    reference: makeReference(doc, options),
    notes: notes.concat(terrainNotes(doc, triangles)),
    gaps,
    warning: explainEmpty(doc, triangles.length, error),
  };
}

function explainEmpty(doc: DocState, triangleCount: number, error: string | null): string | null {
  if (error || triangleCount > 0 || doc.points.length < 3) return null;
  if (doc.method === 'cdt' && doc.insideOnly && doc.constraints.length) {
    return '“Only inside constraint loops” is on, but no constraint loop is closed, so there is nothing inside to triangulate. ' +
      'Close a loop (click its first point again) or untick the option.';
  }
  return null;
}

/** Reference for the spanning ratio; the visibility graph is only built (once) when first needed. */
function makeReference(doc: DocState, options: ComputeOptions): Reference {
  const heights = options.use3D && doc.heights ? doc.heights : undefined;
  const straight = straightReference({ points: doc.points, heights });
  if (options.measure === 'straight' || !doc.constraints.length) return straight;
  let vis: Reference | null = null;
  return {
    kind: 'visibility',
    distancesFrom(source: number) {
      if (!vis) {
        try {
          vis = visibilityReference(visibilityGraph(doc.points, doc.constraints, heights));
        } catch {
          vis = straight; // invalid (crossing) constraints: fall back to straight lines
        }
      }
      return vis.distancesFrom(source);
    },
  };
}

/** The spanning ratio over all pairs (max, mean, worst pair). */
const LEGACY = {
  'delaunay-1998': 'delaunay', 'greedy-1998': 'greedy', 'cdt-1998': 'cdt', 'greedy-constrained-1998': 'greedy-constrained',
} as const;

/** Pairs of edges that cross or overlap (a correct triangulation has none). */
function countCrossings(points: readonly Point[], edges: readonly Edge[]): number {
  let n = 0;
  for (let i = 0; i < edges.length; i++) {
    for (let j = i + 1; j < edges.length; j++) {
      const [a, b] = edges[i]!, [c, d] = edges[j]!;
      if (edgesConflict(points, a, b, c, d)) n++;
    }
  }
  return n;
}

export function dilation(result: ComputeResult): DilationReport {
  return graphDilation(result.graph, undefined, result.reference);
}

/** Interpolation error of the triangulated surface against the terrain model it was sampled from. */
function terrainNotes(doc: DocState, triangles: readonly Triangle[]): [string, string][] {
  if (!doc.heights || !doc.terrain || !triangles.length) return [];
  const f = terrainFunction(doc.terrain.kind, doc.terrain.seed);
  const e = interpolationError(doc.points, doc.heights, triangles, f, 70);
  return [['Height error (RMS)', e.rms.toFixed(2)], ['Height error (max)', e.max.toFixed(2)]];
}

/**
 * Faces of the 1998 result, plus the triangles its Delaunay loop accepted. Where the
 * truncated circle test kept crossing edges the edges are not a planar mesh and the
 * face search skips those areas; the accepted triangles cover them (overlapping).
 * Counter-clockwise, like every other result.
 */
/** Share of the convex hull not covered by any triangle, estimated on a fine grid. */
function uncoveredShare(points: readonly Point[], triangles: readonly Triangle[]): number {
  const hull = convexHull(points);
  if (hull.length < 3) return 0;
  const H = hull.map((i) => points[i]!);
  const cross = (o: Point, a: Point, b: Point) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const xs = H.map((p) => p.x), ys = H.map((p) => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  // Triangle corners and bounding boxes, for a quick reject.
  const T = triangles.map(([a, b, c]) => {
    const A = points[a]!, B = points[b]!, C = points[c]!;
    return { A, B, C, lx: Math.min(A.x, B.x, C.x), hx: Math.max(A.x, B.x, C.x), ly: Math.min(A.y, B.y, C.y), hy: Math.max(A.y, B.y, C.y) };
  });
  const N = 160;
  let inside = 0, missed = 0;
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const q = { x: x0 + ((x1 - x0) * (i + 0.5)) / N, y: y0 + ((y1 - y0) * (j + 0.5)) / N };
      if (!H.every((p, k) => cross(p, H[(k + 1) % H.length]!, q) > 0)) continue;
      inside++;
      const hit = T.some((t) => {
        if (q.x < t.lx || q.x > t.hx || q.y < t.ly || q.y > t.hy) return false;
        const s1 = cross(t.A, t.B, q), s2 = cross(t.B, t.C, q), s3 = cross(t.C, t.A, q);
        return (s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0);
      });
      if (!hit) missed++;
    }
  }
  return inside ? missed / inside : 0;
}

function withAccepted(points: readonly Point[], faces: Triangle[], accepted: readonly [number, number, number][]): Triangle[] {
  const key = (t: readonly number[]) => [...t].sort((p, q) => p - q).join(',');
  const have = new Set(faces.map(key));
  const out = [...faces];
  for (const t of accepted) {
    if (have.has(key(t))) continue;
    const [a, b, c] = t, A = points[a]!, B = points[b]!, C = points[c]!;
    const o = (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x);
    if (o === 0) continue;
    out.push(o > 0 ? [a, b, c] : [a, c, b]);
    have.add(key(t));
  }
  return out;
}

/** Turn an error from the algorithms into a sentence for the user. */
export function friendlyError(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  let m: RegExpMatchArray | null;
  if ((m = msg.match(/^constraints (\d+)–(\d+) and (\d+)–(\d+) cross$/))) {
    return `Constraints ${m[1]}–${m[2]} and ${m[3]}–${m[4]} cross each other. Constraints can meet at a point but not cross: delete one with the Constraints tool (right-click it).`;
  }
  if ((m = msg.match(/^polygon is not simple: edge (\d+) meets edge (\d+)$/))) {
    return `Ear clipping joins the points in the order you added them, and those sides cross (after points ${m[1]} and ${m[2]}). Add the points in order around the shape, or choose another method.`;
  }
  if (/^a polygon needs at least 3 distinct vertices/.test(msg)) return 'Ear clipping needs at least 3 different points.';
  if (msg === 'polygon has zero area') return 'The points all lie on one line, so there is no polygon to cut into triangles.';
  if (/^ear clipping found no ear/.test(msg)) return 'Ear clipping could not find a corner to cut off: the polygon is too degenerate (points on top of or in line with each other).';
  if ((m = msg.match(/^constraint (\d+)–(\d+) refers to a missing point$/))) return `Constraint ${m[1]}–${m[2]} refers to a point that no longer exists.`;
  return msg.charAt(0).toUpperCase() + msg.slice(1);
}

// ---------------------------------------------------------------------------
// Animation
// ---------------------------------------------------------------------------

export interface Frame {
  /** Edges drawn as the current state; only the first `edgeCount` are used if given. */
  readonly edges: readonly Edge[];
  readonly edgeCount?: number;
  /** Triangles to fill, with a role that picks the colour. */
  readonly fills?: readonly { tri: Triangle; role: 'removed' | 'added' | 'ear' }[];
  /** A single edge under consideration. */
  readonly candidate?: { edge: Edge; accepted: boolean };
  readonly focus?: number;
  /** Points already inserted (others drawn faded). */
  readonly inserted?: ReadonlySet<number>;
  /** Draw this triangle's circumcircle (e.g. the circle that makes an edge illegal). */
  readonly circle?: Triangle;
  /** World x of a vertical dividing line (divide and conquer). */
  readonly divider?: number;
  /** Edges being removed at this step (drawn dashed red). */
  readonly removedEdges?: readonly Edge[];
  readonly caption: string;
}

/** Longest animation kept: longer runs show every k-th step (plus the start and the result). */
export const MAX_FRAMES = 600;

/** Why there is nothing to animate, or null if an animation can be recorded. */
export function animationSupport(doc: DocState): string | null {
  if (doc.method === 'none') return 'Choose a triangulation method to animate it.';
  if (doc.points.length < 3) return 'Add at least 3 points.';
  return null;
}

/**
 * Collects animation frames. `make` is only called for steps that are kept, so the
 * cost of snapshotting the state is paid for at most MAX_FRAMES steps.
 */
class Recorder {
  readonly frames: Frame[] = [];
  steps = 0;
  overflow = false;
  private readonly stride: number;
  private readonly cap: number;
  constructor(stride: number, cap: number) {
    this.stride = stride;
    this.cap = cap;
  }
  private lastMake: (() => Frame) | null = null;
  private lastKept = true;

  step(make: () => Frame, force = false): void {
    const keep = force || this.steps % this.stride === 0;
    this.steps++;
    this.lastMake = make;
    this.lastKept = keep;
    if (!keep) return;
    if (this.frames.length >= this.cap) {
      this.overflow = true;
      return;
    }
    this.frames.push(make());
  }

  /** Always show the final step: after the run, the algorithm's state is the finished result. */
  finish(): void {
    if (!this.lastKept && this.lastMake && this.frames.length < this.cap) this.frames.push(this.lastMake());
  }
}

export interface Recording {
  readonly frames: Frame[];
  /** Total steps the algorithm took. */
  readonly steps: number;
  /** Every `stride`-th step is shown (1 = all of them). */
  readonly stride: number;
}

/**
 * Record an animation of the selected method, whatever the input size: if the
 * algorithm takes more than MAX_FRAMES steps it is run again keeping every k-th step.
 * Throws (with a readable message) on invalid input.
 */
export function recordAnimation(doc: DocState): Recording {
  const first = new Recorder(1, MAX_FRAMES);
  record(doc, first);
  first.finish();
  if (!first.overflow) return { frames: first.frames, steps: first.steps, stride: 1 };
  const stride = Math.ceil(first.steps / (MAX_FRAMES - 20));
  const second = new Recorder(stride, Infinity);
  record(doc, second);
  second.finish();
  return { frames: second.frames, steps: second.steps, stride };
}

/** Frames of the selected method (see recordAnimation). */
export function recordFrames(doc: DocState): Frame[] {
  return recordAnimation(doc).frames;
}

const real = (t: Triangle) => t[0] >= 0 && t[1] >= 0 && t[2] >= 0;
const triKey = (t: readonly number[]) => {
  const m = Math.min(...t), k = t.indexOf(m);
  return `${t[k]},${t[(k + 1) % 3]},${t[(k + 2) % 3]}`;
};

function record(doc: DocState, rec: Recorder): void {
  const { points, constraints } = doc;
  switch (doc.method) {
    case 'delaunay-bw': {
      const live = new Map<string, Triangle>();
      const inserted = new Set<number>();
      delaunayBowyerWatson(points, {
        onSeed(t) {
          live.set(triKey(t), t);
          for (const v of t) inserted.add(v);
          rec.step(() => ({
            edges: edgesOfTriangles([t]),
            fills: [{ tri: t, role: 'added' }],
            inserted: new Set(inserted),
            caption: `Start with one triangle on three points (${t.join(', ')})`,
          }), true);
        },
        onInsert(p, cavity, created) {
          const removed = cavity.filter(real);
          inserted.add(p);
          rec.step(() => ({
            edges: edgesOfTriangles([...live.values()]),
            fills: removed.map((tri) => ({ tri, role: 'removed' as const })),
            focus: p,
            inserted: new Set(inserted),
            caption: removed.length
              ? `Add point ${p}: ${removed.length === 1 ? 'one triangle has' : `${removed.length} triangles have`} it inside their circle, so they are removed` +
                (cavity.length > removed.length ? ' (it is also outside the shape so far)' : '')
              : `Add point ${p}: it is outside the shape so far, so it joins the outer edges it can see`,
          }));
          for (const t of cavity) live.delete(triKey(t));
          for (const t of created) if (real(t)) live.set(triKey(t), t);
          rec.step(() => ({
            edges: edgesOfTriangles([...live.values()]),
            fills: created.filter(real).map((tri) => ({ tri, role: 'added' as const })),
            focus: p,
            inserted: new Set(inserted),
            caption: `Fill the gap by joining point ${p} to its edges: ${created.filter(real).length} new triangle${created.filter(real).length === 1 ? '' : 's'}`,
          }));
        },
      });
      break;
    }
    case 'delaunay-dc': {
      const live = new Map<string, Edge>();
      const k = (a: number, b: number) => (a < b ? `${a},${b}` : `${b},${a}`);
      let active: Set<number> | undefined;
      let divider: number | undefined;
      const snapshot = () => [...live.values()];
      delaunayDivideAndConquer(points, {
        onMergeStart(left, right) {
          active = new Set([...left, ...right]);
          divider = (Math.max(...left.map((i) => points[i]!.x)) + Math.min(...right.map((i) => points[i]!.x))) / 2;
          rec.step(() => ({
            edges: snapshot(), inserted: active, divider,
            caption: `Join two halves (${left.length} and ${right.length} points), each already triangulated`,
          }));
        },
        onAddEdge(a, b, stage) {
          live.set(k(a, b), [a, b]);
          const caption =
            stage === 'base' ? `Smallest piece: connect ${a}–${b} (groups of 2 or 3 points are joined directly)`
            : stage === 'tangent' ? `Bottom bridge ${a}–${b}: the first edge joining the halves`
            : `Bridge ${a}–${b}: the next edge joining the halves, with no point inside its circle`;
          rec.step(() => ({ edges: snapshot(), inserted: stage === 'base' ? undefined : active, divider: stage === 'base' ? undefined : divider, candidate: { edge: [a, b], accepted: true }, caption }));
        },
        onDeleteEdge(a, b) {
          live.delete(k(a, b));
          rec.step(() => ({
            edges: snapshot(), inserted: active, divider, candidate: { edge: [a, b], accepted: false },
            caption: `Remove ${a}–${b}: a point of the other half lies inside its circle, so it cannot stay once the halves are joined`,
          }));
        },
        onMergeEnd(all) {
          rec.step(() => ({ edges: snapshot(), inserted: new Set(all), caption: `Joined: ${all.length} points triangulated` }));
        },
      });
      break;
    }
    case 'delaunay-flip': {
      const live = new Map<string, Triangle>();
      let flips = 0;
      delaunayByFlipping(points, {
        observer: {
          onSweepStep(p, created) {
            for (const t of created) live.set(triKey(t), t);
            rec.step(() => ({
              edges: edgesOfTriangles([...live.values()]),
              fills: created.map((tri) => ({ tri, role: 'added' as const })),
              focus: p,
              caption: `Sweep left to right: point ${p} joins every outer edge it can see (${created.length} triangle${created.length === 1 ? '' : 's'})`,
            }));
          },
          onStart() {
            rec.step(() => ({ edges: edgesOfTriangles([...live.values()]), caption: 'Sweep done: a valid triangulation, but full of thin triangles. Now flip edges to improve them.' }), true);
          },
          onFlip([a, b], [c, d], before, after) {
            flips++;
            rec.step(() => ({
              edges: edgesOfTriangles([...live.values()]),
              fills: before.map((tri) => ({ tri, role: 'removed' as const })),
              candidate: { edge: [a, b], accepted: false },
              circle: before[0],
              focus: d,
              caption: `Edge ${a}–${b} should flip: point ${d} is inside the circle through ${a}, ${b} and ${c}`,
            }));
            for (const t of before) live.delete(triKey(t));
            for (const t of after) live.set(triKey(t), t);
            rec.step(() => ({
              edges: edgesOfTriangles([...live.values()]),
              fills: after.map((tri) => ({ tri, role: 'added' as const })),
              candidate: { edge: [c, d], accepted: true },
              caption: `Flip ${a}–${b} to ${c}–${d} (flip ${flips})`,
            }));
          },
        },
      });
      rec.step(() => ({ edges: edgesOfTriangles([...live.values()]), caption: `Done after ${flips} flip${flips === 1 ? '' : 's'}: no edge needs flipping, so this is the Delaunay triangulation` }), true);
      break;
    }
    case 'greedy':
    case 'greedy-constrained': {
      const accepted: Edge[] = [];
      const fixed = doc.method === 'greedy-constrained' ? constraints : [];
      const result = greedyTriangulation(points, {
        constraints: fixed,
        observer: {
          onCandidate(i, j, ok) {
            rec.step(() => ({
              edges: accepted,
              edgeCount: accepted.length,
              candidate: { edge: [i, j], accepted: ok },
              caption: ok
                ? `Edge ${i}–${j} (length ${euclidean(points[i]!, points[j]!).toFixed(1)}) crosses nothing: keep it`
                : `Edge ${i}–${j} (length ${euclidean(points[i]!, points[j]!).toFixed(1)}) crosses a kept edge: reject`,
            }));
            if (ok) accepted.push([i, j]);
          },
        },
      });
      // Constraints are accepted before any candidate: prepend them to the shared array.
      accepted.unshift(...result.constrainedEdges);
      const offset = result.constrainedEdges.length;
      for (let k = 0; k < rec.frames.length; k++) {
        const f = rec.frames[k]!;
        rec.frames[k] = { ...f, edgeCount: (f.edgeCount ?? 0) + offset };
      }
      rec.step(() => ({ edges: accepted, caption: `Done: ${result.edges.length} edges, ${result.triangles.length} triangles` }), true);
      break;
    }
    case 'ear-clipping': {
      const ears: Triangle[] = [];
      const ring: Edge[] = points.map((_, k) => [k, (k + 1) % points.length]);
      earClipping(points, {
        onClip(ear) {
          ears.push(ear);
          rec.step(() => ({
            edges: [...ring, ...edgesOfTriangles(ears)],
            fills: [{ tri: ear, role: 'ear' }],
            focus: ear[1],
            caption: `Cut off the corner at point ${ear[1]} (triangle ${ear.join('–')})`,
          }));
        },
      });
      break;
    }
    case 'cdt': {
      const base = delaunayDivideAndConquer(points);
      const live = new Map<string, Triangle>(base.triangles.map((t) => [triKey(t), t]));
      rec.step(() => ({ edges: base.edges, caption: 'Start from the ordinary Delaunay triangulation, ignoring the constraints' }), true);
      const result = constrainedDelaunay(points, constraints, { insideOnly: doc.insideOnly }, {
        onInsertConstraint(edge, removed, added) {
          if (!removed.length) {
            rec.step(() => ({ edges: edgesOfTriangles([...live.values()]), candidate: { edge, accepted: true }, caption: `Constraint ${edge[0]}–${edge[1]} is already an edge: nothing to do` }));
            return;
          }
          rec.step(() => ({
            edges: edgesOfTriangles([...live.values()]),
            fills: removed.map((tri) => ({ tri, role: 'removed' as const })),
            candidate: { edge, accepted: true },
            caption: `Constraint ${edge[0]}–${edge[1]} cuts through ${removed.length === 1 ? 'one triangle' : `${removed.length} triangles`}: remove ${removed.length === 1 ? 'it' : 'them'}`,
          }));
          for (const t of removed) live.delete(triKey(t));
          for (const t of added) live.set(triKey(t), t);
          rec.step(() => ({
            edges: edgesOfTriangles([...live.values()]),
            fills: added.map((tri) => ({ tri, role: 'added' as const })),
            candidate: { edge, accepted: true },
            caption: `Refill each side of ${edge[0]}–${edge[1]} with new triangles`,
          }));
        },
      });
      if (doc.insideOnly) {
        const kept = new Set(result.triangles.map(triKey));
        const outside = [...live.values()].filter((t) => !kept.has(triKey(t)));
        rec.step(() => ({
          edges: edgesOfTriangles([...live.values()]),
          fills: outside.map((tri) => ({ tri, role: 'removed' as const })),
          caption: result.triangles.length
            ? `Remove the ${outside.length} triangle(s) outside the constraint loops`
            : 'Every triangle is outside: no constraint loop is closed, so nothing remains. Close a loop, or untick “Only inside constraint loops”.',
        }), true);
        rec.step(() => ({ edges: result.edges, caption: result.triangles.length ? `Result: ${result.triangles.length} triangle(s) inside the loops` : 'Result: empty (no closed loop)' }), true);
      }
      break;
    }
    case 'delaunay-1998':
    case 'greedy-1998':
    case 'cdt-1998':
    case 'greedy-constrained-1998': {
      const res = triangulate1998(points, constraints, LEGACY[doc.method], 0, (st) => {
        rec.step(() => ({
          edges: st.edges(),
          fills: st.triangle ? [{ tri: st.triangle, role: 'added' as const }] : undefined,
          candidate: st.candidate,
          removedEdges: st.removed?.(),
          caption: st.candidate && !st.triangle && st.caption.startsWith('This edge')
            ? `Edge ${st.candidate.edge[0]}–${st.candidate.edge[1]}: ${st.caption.charAt(0).toLowerCase()}${st.caption.slice(1)}`
            : st.triangle ? `Points ${st.triangle.join(', ')}: ${st.caption.charAt(0).toLowerCase()}${st.caption.slice(1)}` : st.caption,
        }));
      });
      rec.step(() => ({ edges: res.edges, caption: `Done: ${res.edges.length} edges, as the 1998 program left them` }), true);
      break;
    }
    default:
      break;
  }
}
