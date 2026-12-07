/**
 * Terrain: points with heights, triangulated into a TIN (triangulated
 * irregular network) – the classic real-world use of Delaunay triangulations.
 *
 * Height models are smooth functions of (x, y) so that the error of the
 * piecewise-linear surface can be measured against the truth: this is where the
 * choice of triangulation shows. Thin triangles interpolate between distant
 * points and miss the shape; Delaunay avoids them.
 */

import type { Point, Triangle } from '../geometry/types.ts';

export type TerrainKind = 'hills' | 'ridge' | 'volcano' | 'plane';

export const TERRAINS: { id: TerrainKind; label: string }[] = [
  { id: 'hills', label: 'Rolling hills' },
  { id: 'ridge', label: 'Winding ridge' },
  { id: 'volcano', label: 'Volcano with crater' },
  { id: 'plane', label: 'Tilted plane' },
];

function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A smooth height function, designed for the app's 1000 × 800 working area
 * (heights roughly 0–250 in the same units). Same kind + seed → same terrain.
 */
export function terrainFunction(kind: TerrainKind, seed = 1): (x: number, y: number) => number {
  const r = seeded(seed);
  switch (kind) {
    case 'hills': {
      const hills = Array.from({ length: 7 }, () => ({
        x: 80 + r() * 840, y: 60 + r() * 680, h: 50 + r() * 140, s: 90 + r() * 170,
      }));
      const tilt = { x: (r() - 0.5) * 0.06, y: (r() - 0.5) * 0.06 };
      return (x, y) => 20 + tilt.x * x + tilt.y * y +
        hills.reduce((z, k) => z + k.h * Math.exp(-((x - k.x) ** 2 + (y - k.y) ** 2) / (2 * k.s * k.s)), 0);
    }
    case 'ridge': {
      const phase = r() * 2 * Math.PI, amp = 90 + r() * 80, wave = 140 + r() * 80;
      return (x, y) => {
        const d = y - (400 + amp * Math.sin(x / wave + phase));
        return 30 + 200 * Math.exp(-(d * d) / (2 * 70 * 70)) + 0.04 * x;
      };
    }
    case 'volcano': {
      const cx = 420 + r() * 160, cy = 330 + r() * 140;
      return (x, y) => {
        const d = Math.hypot(x - cx, y - cy);
        return 10 + 240 * Math.exp(-((d / 260) ** 2)) - 150 * Math.exp(-((d / 70) ** 2));
      };
    }
    case 'plane': {
      const gx = 0.1 + r() * 0.15, gy = 0.05 + r() * 0.15;
      return (x, y) => 10 + gx * x + gy * y;
    }
  }
}

/** Unit normal (pointing up) of triangle t, with heights scaled by `exaggeration`. */
export function triangleNormal(points: readonly Point[], heights: ArrayLike<number>, t: Triangle, exaggeration = 1): [number, number, number] {
  const [i, j, k] = t;
  const a = points[i]!, b = points[j]!, c = points[k]!;
  const ux = b.x - a.x, uy = b.y - a.y, uz = (heights[j]! - heights[i]!) * exaggeration;
  const vx = c.x - a.x, vy = c.y - a.y, vz = (heights[k]! - heights[i]!) * exaggeration;
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  if (nz < 0) [nx, ny, nz] = [-nx, -ny, -nz];
  const len = Math.hypot(nx, ny, nz) || 1;
  return [nx / len, ny / len, nz / len];
}

/**
 * Lambertian hill-shading in [0, 1] for a unit normal, lit from the given
 * azimuth (degrees clockwise from north, i.e. +y) and altitude above the horizon.
 * The cartographic default is light from the north-west at 45°.
 */
export function hillshade(normal: readonly [number, number, number], azimuth = 315, altitude = 45): number {
  const az = (azimuth * Math.PI) / 180, alt = (altitude * Math.PI) / 180;
  const lx = Math.sin(az) * Math.cos(alt), ly = Math.cos(az) * Math.cos(alt), lz = Math.sin(alt);
  return Math.max(0, normal[0] * lx + normal[1] * ly + normal[2] * lz);
}

/** "Nice" contour interval giving roughly `target` levels across [zmin, zmax]. */
export function contourLevels(zmin: number, zmax: number, target = 12): { interval: number; levels: number[] } {
  const span = zmax - zmin;
  if (!(span > 0)) return { interval: 0, levels: [] };
  const raw = span / target;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const interval = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw)!;
  const levels: number[] = [];
  for (let z = Math.ceil(zmin / interval) * interval; z <= zmax; z += interval) levels.push(z);
  return { interval, levels };
}

export interface ContourSegment {
  readonly level: number;
  readonly a: Point;
  readonly b: Point;
}

/**
 * Contour lines of the piecewise-linear surface: in each triangle, the level
 * set of the linear interpolant is a straight segment between two edges.
 * A vertex exactly at a level is treated as lying very slightly above it, so
 * every segment has two distinct crossing edges and lines join up consistently.
 */
export function contourSegments(
  points: readonly Point[],
  heights: ArrayLike<number>,
  triangles: readonly Triangle[],
  levels: readonly number[],
): ContourSegment[] {
  const out: ContourSegment[] = [];
  for (const t of triangles) {
    const z = t.map((v) => heights[v]!);
    const lo = Math.min(...z), hi = Math.max(...z);
    for (const level of levels) {
      if (level < lo || level >= hi) continue;
      const above = z.map((h) => h >= level);
      const cross: Point[] = [];
      for (let e = 0; e < 3; e++) {
        const i = e, j = (e + 1) % 3;
        if (above[i] === above[j]) continue;
        const s = (level - z[i]!) / (z[j]! - z[i]!);
        const p = points[t[i]!]!, q = points[t[j]!]!;
        cross.push({ x: p.x + s * (q.x - p.x), y: p.y + s * (q.y - p.y) });
      }
      if (cross.length === 2) out.push({ level, a: cross[0]!, b: cross[1]! });
    }
  }
  return out;
}

/** Linear interpolation of heights at p inside triangle t (barycentric), or null if p is outside. */
export function interpolateInTriangle(points: readonly Point[], heights: ArrayLike<number>, t: Triangle, p: Point): number | null {
  const a = points[t[0]]!, b = points[t[1]]!, c = points[t[2]]!;
  const det = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
  if (det === 0) return null;
  const l1 = ((b.x - p.x) * (c.y - p.y) - (c.x - p.x) * (b.y - p.y)) / det;
  const l2 = ((c.x - p.x) * (a.y - p.y) - (a.x - p.x) * (c.y - p.y)) / det;
  const l3 = 1 - l1 - l2;
  const eps = -1e-9;
  if (l1 < eps || l2 < eps || l3 < eps) return null;
  return l1 * heights[t[0]]! + l2 * heights[t[1]]! + l3 * heights[t[2]]!;
}

export interface InterpolationError {
  /** Root-mean-square difference between the TIN and the true surface. */
  readonly rms: number;
  readonly max: number;
  /** Sample points that fell inside the triangulation. */
  readonly samples: number;
}

/**
 * How well the triangulated surface reproduces the true height function:
 * sample a regular grid over the triangulation's bounding box and compare the
 * linear interpolant with `truth` wherever a sample lies inside a triangle.
 */
export function interpolationError(
  points: readonly Point[],
  heights: ArrayLike<number>,
  triangles: readonly Triangle[],
  truth: (x: number, y: number) => number,
  grid = 80,
): InterpolationError {
  if (!triangles.length) return { rms: 0, max: 0, samples: 0 };
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const t of triangles) for (const v of t) {
    const p = points[v]!;
    x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x);
    y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
  }
  // Bucket triangles by bounding box so each sample checks only a few.
  const B = 32;
  const bw = (x1 - x0) / B || 1, bh = (y1 - y0) / B || 1;
  const buckets: number[][] = Array.from({ length: B * B }, () => []);
  const cell = (x: number, y: number) => [Math.min(B - 1, Math.max(0, Math.floor((x - x0) / bw))), Math.min(B - 1, Math.max(0, Math.floor((y - y0) / bh)))] as const;
  triangles.forEach((t, i) => {
    const xs = t.map((v) => points[v]!.x), ys = t.map((v) => points[v]!.y);
    const [ia, ja] = cell(Math.min(...xs), Math.min(...ys));
    const [ib, jb] = cell(Math.max(...xs), Math.max(...ys));
    for (let a = ia; a <= ib; a++) for (let b = ja; b <= jb; b++) buckets[b * B + a]!.push(i);
  });

  let sum = 0, max = 0, samples = 0;
  for (let gi = 0; gi < grid; gi++) {
    for (let gj = 0; gj < grid; gj++) {
      const p = { x: x0 + ((gi + 0.5) / grid) * (x1 - x0), y: y0 + ((gj + 0.5) / grid) * (y1 - y0) };
      const [a, b] = cell(p.x, p.y);
      for (const i of buckets[b * B + a]!) {
        const z = interpolateInTriangle(points, heights, triangles[i]!, p);
        if (z === null) continue;
        const err = Math.abs(z - truth(p.x, p.y));
        sum += err * err;
        if (err > max) max = err;
        samples++;
        break;
      }
    }
  }
  return { rms: samples ? Math.sqrt(sum / samples) : 0, max, samples };
}
