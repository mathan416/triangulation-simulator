/**
 * "Shade by" modes: turn a measurement into a colour per triangle (or per
 * Voronoi cell), plus the legend that explains it.
 *
 * Colour rules (see the dataviz guidelines): a magnitude uses ONE hue from
 * light to dark; identity (method difference) uses the first two categorical
 * slots, which are validated as a colour-blind-safe pair; text is never
 * coloured; every encoding has a legend.
 */

import { dijkstra, vertexDilation } from '../analysis/paths.ts';
import { triangleQuality } from '../analysis/quality.ts';
import { contourLevels, contourSegments, hillshade, triangleNormal, type ContourSegment } from '../analysis/terrain.ts';
import { voronoiCells } from '../analysis/voronoi.ts';
import type { Edge, Point, Triangle } from '../geometry/types.ts';
import { delaunayDivideAndConquer } from '../triangulation/delaunay-divide-conquer.ts';
import { compute, type ComputeResult } from './compute.ts';
import { METHODS, type DocState, type Method } from './model.ts';

export type ShadeMode = 'none' | 'quality' | 'stretch-from' | 'vertex-stretch' | 'difference' | 'elevation';

export const SHADE_MODES: { id: ShadeMode; label: string }[] = [
  { id: 'none', label: 'Nothing' },
  { id: 'quality', label: 'Triangle quality (smallest angle)' },
  { id: 'stretch-from', label: 'Spanning ratio from a point' },
  { id: 'vertex-stretch', label: 'Worst spanning ratio per point (Voronoi cells)' },
  { id: 'difference', label: 'Difference from another method' },
  { id: 'elevation', label: 'Elevation (terrain)' },
];

/** Sequential blue (reference palette steps 100 → 700). */
export const BLUE = ['#cce3fd', '#9dc8f7', '#6aabf1', '#338ced', '#2370cd', '#1757ac', '#0e3d7e'];
/** Second sequential context: one-hue orange, light → dark (elevation). */
export const ORANGE = ['#fde7da', '#fbc9ab', '#f8a578', '#f47230', '#d4581c', '#a94313', '#7a2f0c'];
export const CATEGORICAL = { first: '#257de0', second: '#f47230' };
export const NOT_CONNECTED = '#a3a3a3';
/** Neutral fill for "the same in both" (difference): recedes behind the categorical colours. */
export const SAME = '#e4e0d7';

export interface Legend {
  readonly title: string;
  /** Continuous ramp with end labels (light end first). */
  readonly ramp?: { colors: readonly string[]; from: string; to: string };
  readonly swatches?: readonly { color: string; label: string; dashed?: boolean }[];
  readonly note?: string;
}

export interface Shading {
  /** Fill colour per result triangle (same order as result.triangles), or null. */
  readonly triangleFill: (string | null)[] | null;
  /** Coloured polygons drawn instead of triangle fills (Voronoi cells). */
  readonly cells: { poly: Point[]; color: string }[] | null;
  /** Extra edges to draw (dashed), e.g. edges only in the compared method. */
  readonly extraEdges: { edges: Edge[]; color: string } | null;
  /** Edges of the current result to emphasise (solid), e.g. edges only in this method. */
  readonly ownEdges?: { edges: Edge[]; color: string } | null;
  readonly legend: Legend | null;
}

export const NO_SHADING: Shading = { triangleFill: null, cells: null, extraEdges: null, legend: null };

export interface ShadingContext {
  readonly mode: ShadeMode;
  readonly doc: DocState;
  readonly result: ComputeResult;
  /** Start point for "stretch from a point". */
  readonly source: number | null;
  readonly compareWith: Method;
  readonly use3D: boolean;
}

const VERTEX_STRETCH_LIMIT = 400;

export function computeShading(ctx: ShadingContext): Shading {
  const s = shade(ctx);
  // The 1998 methods can leave holes: say so, or blank areas look like a shading fault.
  const gaps = ctx.result.gaps;
  if (gaps && s.triangleFill && s.legend) {
    const hole = 'Blank areas: the 1998 program left no triangle there';
    return { ...s, legend: { ...s.legend, note: s.legend.note ? `${s.legend.note} · ${hole}` : hole } };
  }
  return s;
}

function shade(ctx: ShadingContext): Shading {
  const { mode, doc, result } = ctx;
  const P = doc.points;
  const tris = result.triangles;
  if (mode === 'none') return NO_SHADING;
  if (!tris.length && mode !== 'vertex-stretch') {
    return { ...NO_SHADING, legend: { title: label(mode), note: 'No triangles to shade.' } };
  }

  switch (mode) {
    case 'quality': {
      const q = triangleQuality(P, tris);
      return {
        ...NO_SHADING,
        triangleFill: [...q.minAngles].map((a) => rampColor(BLUE, 1 - Math.min(60, a) / 60)),
        legend: {
          title: 'Smallest angle of each triangle',
          ramp: { colors: BLUE, from: '60° well shaped', to: '0° sliver' },
          note: `worst ${q.worst.toFixed(1)}° · ${q.slivers} sliver${q.slivers === 1 ? '' : 's'} under 10°`,
        },
      };
    }

    case 'stretch-from': {
      // Until a start point is chosen, start from the point nearest the middle.
      const chosen = ctx.source !== null && !!P[ctx.source];
      const s = chosen ? ctx.source! : centralPoint(P);
      if (s === null) return { ...NO_SHADING, legend: { title: 'Spanning ratio from a point', note: 'No points.' } };
      const tree = dijkstra(result.graph, s);
      const ref = result.reference.distancesFrom(s);
      const value = P.map((_, v) => (v === s ? 1 : tree.dist[v]! / Math.max(ref[v]!, 1e-12)));
      const finite = value.filter((v) => Number.isFinite(v));
      const hi = Math.max(1.05, ...finite);
      const fill = tris.map((t) => {
        const vals = t.map((v) => value[v]!);
        if (vals.some((v) => !Number.isFinite(v))) return NOT_CONNECTED;
        return rampColor(BLUE, (vals.reduce((a, b) => a + b, 0) / 3 - 1) / (hi - 1));
      });
      const unreachable = value.some((v) => !Number.isFinite(v));
      return {
        ...NO_SHADING,
        triangleFill: fill,
        legend: {
          title: `Spanning ratio from point ${s}${against(ctx)}${ctx.use3D ? ', 3D distances' : ''}`,
          ramp: { colors: BLUE, from: '1.00', to: hi.toFixed(2) },
          swatches: unreachable ? [{ color: NOT_CONNECTED, label: 'not connected' }] : undefined,
          note: chosen
            ? 'each triangle shows the average of its corners'
            : 'each triangle shows the average of its corners · starting from the middle point: choose another with the Shortest path tool',
        },
      };
    }

    case 'vertex-stretch': {
      if (P.length > VERTEX_STRETCH_LIMIT) {
        return { ...NO_SHADING, legend: { title: 'Worst spanning ratio per point', note: `Available up to ${VERTEX_STRETCH_LIMIT} points (it searches every path from every point).` } };
      }
      if (!result.edges.length) return { ...NO_SHADING, legend: { title: 'Worst spanning ratio per point', note: 'No edges.' } };
      const per = vertexDilation(result.graph, result.reference);
      const values = [...per].filter((v) => v > 0);
      const finite = values.filter((v) => Number.isFinite(v));
      const hi = Math.max(1.05, ...finite);
      const dt = delaunayDivideAndConquer(P);
      const cells = voronoiCells(P, dt.edges, paddedBox(P));
      const colored = cells.flatMap((poly, v) => {
        const d = per[v]!;
        if (!poly.length || d === 0) return [];
        return [{ poly, color: Number.isFinite(d) ? rampColor(BLUE, (d - 1) / (hi - 1)) : NOT_CONNECTED }];
      });
      return {
        ...NO_SHADING,
        cells: colored,
        legend: {
          title: `Worst spanning ratio from each point${against(ctx)}${ctx.use3D ? ', 3D' : ''}`,
          ramp: { colors: BLUE, from: '1.00', to: hi.toFixed(2) },
          swatches: finite.length < values.length ? [{ color: NOT_CONNECTED, label: 'not connected to every point' }] : undefined,
          note: 'each point colours the area closest to it',
        },
      };
    }

    case 'difference': {
      const other = compute({ ...doc, method: ctx.compareWith });
      const otherName = METHODS.find((m) => m.id === ctx.compareWith)!.label;
      const thisName = METHODS.find((m) => m.id === doc.method)!.label;
      if (other.error) return { ...NO_SHADING, legend: { title: `Compared with ${otherName}`, note: other.error } };
      const key = (t: Triangle) => [...t].sort((a, b) => a - b).join(',');
      const theirs = new Set(other.triangles.map(key));
      const mine = new Set(result.edges.map(([a, b]) => `${a},${b}`));
      const theirEdges = new Set(other.edges.map(([a, b]) => `${a},${b}`));
      const fill = tris.map((t) => (theirs.has(key(t)) ? SAME : CATEGORICAL.second));
      const extra = other.edges.filter(([a, b]) => !mine.has(`${a},${b}`));
      const own = result.edges.filter(([a, b]) => !theirEdges.has(`${a},${b}`));
      const differing = fill.filter((f) => f !== SAME).length;
      const mineTris = new Set(tris.map(key));
      const missing = other.triangles.filter((t) => !mineTris.has(key(t))).length;
      return {
        ...NO_SHADING,
        triangleFill: fill,
        extraEdges: { edges: extra, color: CATEGORICAL.first },
        ownEdges: { edges: own, color: CATEGORICAL.second },
        legend: {
          title: `${thisName} vs ${otherName}`,
          swatches: [
            { color: CATEGORICAL.second, label: `triangles and edges only in ${short(thisName)}` },
            { color: CATEGORICAL.first, label: `edges only in ${short(otherName)}`, dashed: true },
            { color: SAME, label: 'triangles in both' },
          ],
          note: `${differing} of ${tris.length} triangles not in ${short(otherName)}; ${missing} of its ${other.triangles.length} missing here`,
        },
      };
    }

    case 'elevation': {
      const h = doc.heights;
      if (!h) return { ...NO_SHADING, legend: { title: 'Elevation', note: 'No heights yet: choose a terrain and press “Add heights”.' } };
      const lo = Math.min(...h), hi = Math.max(...h);
      const fill = tris.map((t) => {
        const z = (h[t[0]]! + h[t[1]]! + h[t[2]]!) / 3;
        const shade = hillshade(triangleNormal(P, h, t, 2));
        return mix(rampColor(ORANGE, hi > lo ? (z - lo) / (hi - lo) : 0), 0.45 + 0.55 * shade);
      });
      return {
        ...NO_SHADING,
        triangleFill: fill,
        legend: { title: 'Elevation, hill-shaded from the north-west', ramp: { colors: ORANGE, from: lo.toFixed(0), to: hi.toFixed(0) } },
      };
    }
  }
  return NO_SHADING;
}

/** Index of the point nearest the centre of the points' bounding box, or null. */
function centralPoint(P: readonly Point[]): number | null {
  if (!P.length) return null;
  const xs = P.map((p) => p.x), ys = P.map((p) => p.y);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  let best = 0;
  for (let i = 1; i < P.length; i++) {
    if ((P[i]!.x - cx) ** 2 + (P[i]!.y - cy) ** 2 < (P[best]!.x - cx) ** 2 + (P[best]!.y - cy) ** 2) best = i;
  }
  return best;
}

/** Contour lines of the current triangulated surface, or null if there are no heights. */
export function computeContours(doc: DocState, triangles: readonly Triangle[]): { segments: ContourSegment[]; interval: number } | null {
  const h = doc.heights;
  if (!h || !triangles.length) return null;
  const { interval, levels } = contourLevels(Math.min(...h), Math.max(...h), 14);
  return { segments: contourSegments(doc.points, h, triangles, levels), interval };
}

/** Legend suffix saying what the ratio is measured against (only differs with constraints). */
function against(ctx: ShadingContext): string {
  return ctx.result.reference.kind === 'visibility' ? ' (vs visibility graph)' : ctx.doc.constraints.length ? ' (vs straight lines)' : '';
}

function label(mode: ShadeMode): string {
  return SHADE_MODES.find((m) => m.id === mode)!.label;
}

function short(name: string): string {
  return name.replace(/^Delaunay — /, '').replace(/ \(.*\)$/, '');
}

function paddedBox(points: readonly Point[]) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of points) {
    x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x);
    y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
  }
  const pad = Math.max(x1 - x0, y1 - y0, 1) * 0.06;
  return { x0: x0 - pad, y0: y0 - pad, x1: x1 + pad, y1: y1 + pad };
}

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Colour at t ∈ [0, 1] along a ramp, interpolating between its steps. */
export function rampColor(ramp: readonly string[], t: number): string {
  const x = Math.max(0, Math.min(1, Number.isFinite(t) ? t : 1)) * (ramp.length - 1);
  const i = Math.min(ramp.length - 2, Math.floor(x));
  const f = x - i;
  const a = hexToRgb(ramp[i]!), b = hexToRgb(ramp[i + 1]!);
  return `rgb(${a.map((v, k) => Math.round(v + f * (b[k]! - v))).join(',')})`;
}

/** Scale an rgb(...) or #hex colour's brightness (used for hill-shading). */
export function mix(color: string, brightness: number): string {
  const rgb = color.startsWith('#') ? hexToRgb(color) : (color.match(/\d+/g)!.map(Number) as [number, number, number]);
  return `rgb(${rgb.map((v) => Math.round(Math.min(255, v * brightness))).join(',')})`;
}
