/**
 * Runs the selected method on the document and, on request, records an
 * animation: a list of frames showing the algorithm's intermediate states.
 */

import { buildGraph, graphDilation, straightReference, type DilationReport, type Graph, type Reference } from '../analysis/paths.ts';
import { visibilityGraph, visibilityReference } from '../analysis/visibility.ts';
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
        triangles = facesOfPlanarGraph(points, edges, 3);
        if (method === 'cdt-1998' || method === 'greedy-constrained-1998') constrainedEdges = constraints.map(([a, b]): Edge => (a < b ? [a, b] : [b, a]));
        const crossings = countCrossings(points, edges);
        notes.push(['Crossing edges', crossings ? `${crossings} pair${crossings === 1 ? '' : 's'}` : 'none']);
        notes.push(['Spanning ratio (as the 1998 program reported it)', legacy.reportedRatio === null ? 'over 150 points: skipped' : legacy.reportedRatio.toFixed(5)]);
        break;
      }
    }
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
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
  readonly caption: string;
}

export const ANIMATION_LIMITS: Partial<Record<Method, number>> = {
  'delaunay-bw': 400,
  'delaunay-dc': 300,
  'delaunay-flip': 300,
  cdt: 600,
  greedy: 120,
  'greedy-constrained': 120,
  'ear-clipping': 400,
};

export function animationSupport(doc: DocState): string | null {
  const limit = ANIMATION_LIMITS[doc.method];
  if (limit === undefined) {
    return 'Nothing to animate.';
  }
  if (doc.points.length > limit) return `Animation is limited to ${limit} points for this method.`;
  if (doc.points.length < 3) return 'Add at least 3 points.';
  return null;
}

const real = (t: Triangle) => t[0] >= 0 && t[1] >= 0 && t[2] >= 0;
const triKey = (t: readonly number[]) => {
  const m = Math.min(...t), k = t.indexOf(m);
  return `${t[k]},${t[(k + 1) % 3]},${t[(k + 2) % 3]}`;
};

/** Record the frames of the selected method. Throws (with a readable message) on invalid input. */
export function recordFrames(doc: DocState): Frame[] {
  const { points, constraints } = doc;
  const frames: Frame[] = [];
  switch (doc.method) {
    case 'delaunay-bw': {
      const live = new Map<string, Triangle>();
      const inserted = new Set<number>();
      delaunayBowyerWatson(points, {
        onSeed(t) {
          live.set(triKey(t), t);
          for (const v of t) inserted.add(v);
          frames.push({
            edges: edgesOfTriangles([t]),
            fills: [{ tri: t, role: 'added' }],
            inserted: new Set(inserted),
            caption: `Start with a triangle on three points (${t.join(', ')}); the outside is covered by "ghost" triangles`,
          });
        },
        onInsert(p, cavity, created) {
          const removed = cavity.filter(real);
          inserted.add(p);
          frames.push({
            edges: edgesOfTriangles([...live.values()]),
            fills: removed.map((tri) => ({ tri, role: 'removed' as const })),
            focus: p,
            inserted: new Set(inserted),
            caption: removed.length
              ? `Insert point ${p}: the ${removed.length} triangle(s) whose circumcircle contains it form the cavity` +
                (cavity.length > removed.length ? ' (it also lies outside the hull)' : '')
              : `Insert point ${p}: it lies outside the hull, so it connects to the hull edges it can see`,
          });
          for (const t of cavity) live.delete(triKey(t));
          for (const t of created) if (real(t)) live.set(triKey(t), t);
          frames.push({
            edges: edgesOfTriangles([...live.values()]),
            fills: created.filter(real).map((tri) => ({ tri, role: 'added' as const })),
            focus: p,
            inserted: new Set(inserted),
            caption: `Connect point ${p} to the cavity boundary: ${created.filter(real).length} new triangle(s)`,
          });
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
          frames.push({
            edges: snapshot(), inserted: active, divider,
            caption: `Merge: left half (${left.length} points) and right half (${right.length} points), each already triangulated`,
          });
        },
        onAddEdge(a, b, stage) {
          live.set(k(a, b), [a, b]);
          const caption =
            stage === 'base' ? `Base case: connect ${a}–${b} (2 or 3 points are triangulated directly)`
            : stage === 'tangent' ? `Lower common tangent ${a}–${b}: the first edge joining the halves`
            : `Add cross edge ${a}–${b}: the next candidate whose circle is empty`;
          frames.push({ edges: snapshot(), inserted: stage === 'base' ? undefined : active, divider: stage === 'base' ? undefined : divider, candidate: { edge: [a, b], accepted: true }, caption });
        },
        onDeleteEdge(a, b) {
          live.delete(k(a, b));
          frames.push({
            edges: snapshot(), inserted: active, divider, candidate: { edge: [a, b], accepted: false },
            caption: `Delete ${a}–${b}: it fails the in-circle test against the current cross edge, so it cannot be Delaunay after the merge`,
          });
        },
        onMergeEnd(all) {
          frames.push({ edges: snapshot(), inserted: new Set(all), caption: `Merged: ${all.length} points triangulated` });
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
            frames.push({
              edges: edgesOfTriangles([...live.values()]),
              fills: created.map((tri) => ({ tri, role: 'added' as const })),
              focus: p,
              caption: `Sweep left to right: point ${p} joins every hull edge it can see (${created.length} triangle${created.length === 1 ? '' : 's'})`,
            });
          },
          onStart() {
            frames.push({ edges: edgesOfTriangles([...live.values()]), caption: 'Sweep done: a valid triangulation, but full of thin triangles. Now flip illegal edges.' });
          },
          onFlip([a, b], [c, d], before, after) {
            flips++;
            frames.push({
              edges: edgesOfTriangles([...live.values()]),
              fills: before.map((tri) => ({ tri, role: 'removed' as const })),
              candidate: { edge: [a, b], accepted: false },
              circle: before[0],
              focus: d,
              caption: `Edge ${a}–${b} is illegal: point ${d} lies inside the circumcircle of ${a}, ${b}, ${c}`,
            });
            for (const t of before) live.delete(triKey(t));
            for (const t of after) live.set(triKey(t), t);
            frames.push({
              edges: edgesOfTriangles([...live.values()]),
              fills: after.map((tri) => ({ tri, role: 'added' as const })),
              candidate: { edge: [c, d], accepted: true },
              caption: `Flip ${a}–${b} to ${c}–${d} (flip ${flips})`,
            });
          },
        },
      });
      frames.push({ edges: edgesOfTriangles([...live.values()]), caption: `No illegal edges remain after ${flips} flips: the triangulation is Delaunay` });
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
            frames.push({
              edges: accepted,
              edgeCount: accepted.length,
              candidate: { edge: [i, j], accepted: ok },
              caption: ok
                ? `Edge ${i}–${j} (length ${euclidean(points[i]!, points[j]!).toFixed(1)}) crosses nothing: keep it`
                : `Edge ${i}–${j} (length ${euclidean(points[i]!, points[j]!).toFixed(1)}) crosses a kept edge: reject`,
            });
            if (ok) accepted.push([i, j]);
          },
        },
      });
      // Constraints are accepted before any candidate: prepend them to the shared array.
      accepted.unshift(...result.constrainedEdges);
      const offset = result.constrainedEdges.length;
      for (let k = 0; k < frames.length; k++) {
        const f = frames[k]!;
        frames[k] = { ...f, edgeCount: (f.edgeCount ?? 0) + offset };
      }
      frames.push({ edges: accepted, caption: `Done: ${result.edges.length} edges, ${result.triangles.length} triangles` });
      break;
    }
    case 'ear-clipping': {
      const ears: Triangle[] = [];
      const ring: Edge[] = points.map((_, k) => [k, (k + 1) % points.length]);
      earClipping(points, {
        onClip(ear) {
          ears.push(ear);
          frames.push({
            edges: [...ring, ...edgesOfTriangles(ears)],
            fills: [{ tri: ear, role: 'ear' }],
            focus: ear[1],
            caption: `Clip ear at vertex ${ear[1]} (triangle ${ear.join('–')})`,
          });
        },
      });
      break;
    }
    case 'cdt': {
      const base = delaunayDivideAndConquer(points);
      const live = new Map<string, Triangle>(base.triangles.map((t) => [triKey(t), t]));
      frames.push({ edges: base.edges, caption: 'Start from the unconstrained Delaunay triangulation' });
      const result = constrainedDelaunay(points, constraints, { insideOnly: doc.insideOnly }, {
        onInsertConstraint(edge, removed, added) {
          if (!removed.length) {
            frames.push({ edges: edgesOfTriangles([...live.values()]), candidate: { edge, accepted: true }, caption: `Constraint ${edge[0]}–${edge[1]} is already an edge` });
            return;
          }
          frames.push({
            edges: edgesOfTriangles([...live.values()]),
            fills: removed.map((tri) => ({ tri, role: 'removed' as const })),
            candidate: { edge, accepted: true },
            caption: `Constraint ${edge[0]}–${edge[1]} crosses ${removed.length} triangle(s): remove them`,
          });
          for (const t of removed) live.delete(triKey(t));
          for (const t of added) live.set(triKey(t), t);
          frames.push({
            edges: edgesOfTriangles([...live.values()]),
            fills: added.map((tri) => ({ tri, role: 'added' as const })),
            candidate: { edge, accepted: true },
            caption: `Retriangulate each side of ${edge[0]}–${edge[1]} (Anglada's algorithm)`,
          });
        },
      });
      if (doc.insideOnly) {
        const kept = new Set(result.triangles.map(triKey));
        const outside = [...live.values()].filter((t) => !kept.has(triKey(t)));
        frames.push({
          edges: edgesOfTriangles([...live.values()]),
          fills: outside.map((tri) => ({ tri, role: 'removed' as const })),
          caption: result.triangles.length
            ? `Remove the ${outside.length} triangle(s) outside the constraint loops`
            : 'Every triangle is outside: no constraint loop is closed, so nothing remains. Close a loop or untick “Only inside constraint loops”.',
        });
        frames.push({ edges: result.edges, caption: result.triangles.length ? `Result: ${result.triangles.length} triangle(s) inside the loops` : 'Result: empty (no closed loop)' });
      }
      break;
    }
    default:
      break;
  }
  return frames;
}
