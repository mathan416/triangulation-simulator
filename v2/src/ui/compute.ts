/**
 * Runs the selected method on the document and, on request, records an
 * animation: a list of frames showing the algorithm's intermediate states.
 */

import { buildGraph, graphDilation, type DilationReport, type Graph } from '../analysis/paths.ts';
import { edgesOfTriangles, euclidean } from '../geometry/points.ts';
import { predicateStats, resetPredicateStats } from '../geometry/predicates.ts';
import type { Edge, Point, Triangle } from '../geometry/types.ts';
import { constrainedDelaunay } from '../triangulation/constrained-delaunay.ts';
import { delaunayBowyerWatson } from '../triangulation/delaunay-bowyer-watson.ts';
import { delaunayDivideAndConquer } from '../triangulation/delaunay-divide-conquer.ts';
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
}

/** Above these sizes a method is too slow to recompute on every mouse move. */
export const LIMITS: Partial<Record<Method, number>> = {
  'delaunay-bw': 4000,
  greedy: 500,
  'greedy-constrained': 500,
  'ear-clipping': 3000,
};

export function compute(doc: DocState): ComputeResult {
  const { points, constraints, method } = doc;
  const t0 = performance.now();
  resetPredicateStats();
  let edges: Edge[] = [], triangles: Triangle[] = [], constrainedEdges: Edge[] = [], duplicates: number[] = [];
  let error: string | null = null;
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
    minAngle: minimumAngle(points, triangles),
    graph: buildGraph(points, edges),
  };
}

export function dilation(result: ComputeResult): DilationReport {
  return graphDilation(result.graph);
}

function minimumAngle(points: readonly Point[], triangles: readonly Triangle[]): number | null {
  if (!triangles.length) return null;
  let min = Infinity;
  for (const t of triangles) {
    for (let k = 0; k < 3; k++) {
      const a = points[t[k]!]!, b = points[t[(k + 1) % 3]!]!, c = points[t[(k + 2) % 3]!]!;
      const ux = b.x - a.x, uy = b.y - a.y, vx = c.x - a.x, vy = c.y - a.y;
      const ang = Math.abs(Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy));
      if (ang < min) min = ang;
    }
  }
  return (min * 180) / Math.PI;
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
  readonly caption: string;
}

export const ANIMATION_LIMITS: Partial<Record<Method, number>> = {
  'delaunay-bw': 400,
  cdt: 600,
  greedy: 120,
  'greedy-constrained': 120,
  'ear-clipping': 400,
};

export function animationSupport(doc: DocState): string | null {
  const limit = ANIMATION_LIMITS[doc.method];
  if (limit === undefined) {
    return doc.method === 'delaunay-dc'
      ? 'Divide & conquer is not animated — choose Bowyer–Watson to watch Delaunay being built.'
      : 'Nothing to animate.';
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
      if (doc.insideOnly) frames.push({ edges: result.edges, caption: 'Remove triangles outside the constraint loops' });
      break;
    }
    default:
      break;
  }
  return frames;
}
