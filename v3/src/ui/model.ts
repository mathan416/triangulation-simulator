import { terrainFunction, type TerrainKind } from '../analysis/terrain.ts';
import type { Edge, Point } from '../geometry/types.ts';

export type Method =
  | 'none'
  | 'delaunay-bw'
  | 'delaunay-dc'
  | 'delaunay-flip'
  | 'cdt'
  | 'greedy'
  | 'greedy-constrained'
  | 'ear-clipping'
  | 'delaunay-1998'
  | 'greedy-1998'
  | 'cdt-1998'
  | 'greedy-constrained-1998';

export const METHODS: { id: Method; label: string; hint: string }[] = [
  { id: 'delaunay-dc', label: 'Delaunay — divide & conquer', hint: 'Splits the points in half, triangulates each half, then stitches them together. Fast: try Play to watch the merges' },
  { id: 'delaunay-bw', label: 'Delaunay — Bowyer–Watson', hint: 'Adds points one at a time, replacing the triangles each new point disturbs' },
  { id: 'delaunay-flip', label: 'Delaunay — edge flipping (Lawson)', hint: 'Starts with any triangulation, then flips edges one by one until every triangle is as round as possible' },
  { id: 'cdt', label: 'Constrained Delaunay', hint: 'Delaunay that keeps the edges you draw with the Constraints tool' },
  { id: 'greedy', label: 'Greedy', hint: 'Adds the shortest edges first, skipping any that would cross one already added' },
  { id: 'greedy-constrained', label: 'Constrained Greedy', hint: 'Greedy that keeps the edges you draw with the Constraints tool' },
  { id: 'ear-clipping', label: 'Ear clipping (polygon)', hint: 'Joins the points in the order you added them into a polygon, then cuts off one corner ("ear") at a time. The 1998 program called this Otectomy' },
  { id: 'delaunay-1998', label: 'Delaunay (1998 program)', hint: 'An O(n⁴) algorithm, bugs included: its circle test rounds to whole numbers, so edges can cross or go missing' },
  { id: 'greedy-1998', label: 'Greedy (1998 program)', hint: 'The 1998 greedy triangulation, exactly as written' },
  { id: 'cdt-1998', label: 'Constricted Delaunay (1998 program)', hint: 'The 1998 constrained Delaunay: removes edges crossing each constraint, then refills each side (thesis Figure 2.1)' },
  { id: 'greedy-constrained-1998', label: 'Constricted Greedy (1998 program)', hint: 'The 1998 constrained greedy, exactly as written' },
  { id: 'none', label: 'None', hint: 'Just the points and constraints, no triangles' },
];

export interface DocState {
  readonly points: Point[];
  readonly constraints: Edge[];
  readonly method: Method;
  /** CDT only: keep triangles enclosed by constraint loops. */
  readonly insideOnly: boolean;
  /** Height of each point (terrain), or null for a flat point set. */
  readonly heights: number[] | null;
  /** The height model the heights came from (lets us measure interpolation error); null if imported or none. */
  readonly terrain: { kind: TerrainKind; seed: number } | null;
}

export function emptyDoc(method: Method = 'delaunay-dc'): DocState {
  return { points: [], constraints: [], method, insideOnly: false, heights: null, terrain: null };
}

/** Height for a new point at p: from the terrain model, else the nearest existing point's height. */
function heightAt(doc: DocState, p: Point): number {
  if (doc.terrain) return terrainFunction(doc.terrain.kind, doc.terrain.seed)(p.x, p.y);
  let best = 0, bestD = Infinity;
  doc.points.forEach((q, i) => {
    const d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = doc.heights?.[i] ?? 0;
    }
  });
  return best;
}

/** Give every point a height from a terrain model. */
export function applyTerrain(doc: DocState, kind: TerrainKind, seed: number): DocState {
  const f = terrainFunction(kind, seed);
  return { ...doc, heights: doc.points.map((p) => f(p.x, p.y)), terrain: { kind, seed } };
}

export function removeTerrain(doc: DocState): DocState {
  return { ...doc, heights: null, terrain: null };
}

/** Linear undo history of immutable snapshots. */
export class History {
  private past: DocState[] = [];
  private future: DocState[] = [];
  current: DocState;

  constructor(initial: DocState) {
    this.current = initial;
  }

  /** Record a new state. `coalesce` merges with the previous change (used while dragging). */
  push(next: DocState, coalesce = false): void {
    if (!coalesce) this.past.push(this.current);
    if (this.past.length > 500) this.past.shift();
    this.future = [];
    this.current = next;
  }

  /** Replace the current state without creating an undo step. */
  replace(next: DocState): void {
    this.current = next;
  }

  undo(): boolean {
    const prev = this.past.pop();
    if (!prev) return false;
    this.future.push(this.current);
    this.current = prev;
    return true;
  }

  redo(): boolean {
    const next = this.future.pop();
    if (!next) return false;
    this.past.push(this.current);
    this.current = next;
    return true;
  }

  get canUndo(): boolean {
    return this.past.length > 0;
  }
  get canRedo(): boolean {
    return this.future.length > 0;
  }
}

// ---------------------------------------------------------------------------
// Document edits (pure functions)
// ---------------------------------------------------------------------------

export function addPoint(doc: DocState, p: Point): DocState {
  const heights = doc.heights ? [...doc.heights, heightAt(doc, p)] : null;
  return { ...doc, points: [...doc.points, p], heights };
}

/** Move a point. On a modelled terrain its height follows the ground; imported heights move with the point. */
export function movePoint(doc: DocState, i: number, p: Point): DocState {
  const points = doc.points.slice();
  points[i] = p;
  let heights = doc.heights;
  if (heights && doc.terrain) {
    heights = heights.slice();
    heights[i] = terrainFunction(doc.terrain.kind, doc.terrain.seed)(p.x, p.y);
  }
  return { ...doc, points, heights };
}

/** Delete a point, dropping constraints that use it and renumbering the rest. */
export function deletePoint(doc: DocState, i: number): DocState {
  const points = doc.points.filter((_, k) => k !== i);
  const heights = doc.heights ? doc.heights.filter((_, k) => k !== i) : null;
  const shift = (v: number) => (v > i ? v - 1 : v);
  const constraints = doc.constraints
    .filter(([a, b]) => a !== i && b !== i)
    .map(([a, b]): Edge => [shift(a), shift(b)]);
  return { ...doc, points, constraints, heights };
}

export function addConstraint(doc: DocState, a: number, b: number): DocState {
  if (a === b) return doc;
  const e: Edge = a < b ? [a, b] : [b, a];
  if (doc.constraints.some(([x, y]) => x === e[0] && y === e[1])) return doc;
  return { ...doc, constraints: [...doc.constraints, e] };
}

export function deleteConstraint(doc: DocState, k: number): DocState {
  return { ...doc, constraints: doc.constraints.filter((_, j) => j !== k) };
}

// ---------------------------------------------------------------------------
// Point generators
// ---------------------------------------------------------------------------

function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Generator = 'uniform' | 'clustered' | 'grid' | 'circle' | 'polygon' | 'terrain';

/** Generate points in a 1000 × 800 box (integer coordinates, like v1's clicks). */
export function generate(kind: Generator, n: number, seed = Date.now()): { points: Point[]; constraints: Edge[] } {
  const r = seededRandom(seed);
  const W = 1000, H = 800;
  const round = (p: Point): Point => ({ x: Math.round(p.x), y: Math.round(p.y) });
  switch (kind) {
    case 'uniform':
      return { points: Array.from({ length: n }, () => round({ x: r() * W, y: r() * H })), constraints: [] };
    case 'clustered': {
      const centres = Array.from({ length: Math.max(2, Math.round(Math.sqrt(n) / 2)) }, () => ({ x: 100 + r() * (W - 200), y: 100 + r() * (H - 200) }));
      const gauss = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
      return {
        points: Array.from({ length: n }, () => {
          const c = centres[Math.floor(r() * centres.length)]!;
          return round({ x: c.x + gauss() * 45, y: c.y + gauss() * 45 });
        }),
        constraints: [],
      };
    }
    case 'grid': {
      const cols = Math.max(2, Math.round(Math.sqrt((n * W) / H)));
      const rows = Math.max(2, Math.round(n / cols));
      const step = Math.min(W / cols, H / rows);
      const points: Point[] = [];
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) points.push({ x: 50 + i * step, y: 50 + j * step });
      return { points, constraints: [] };
    }
    case 'circle':
      return {
        points: Array.from({ length: n }, (_, k) => ({
          x: W / 2 + 350 * Math.cos((2 * Math.PI * k) / n),
          y: H / 2 + 350 * Math.sin((2 * Math.PI * k) / n),
        })),
        constraints: [],
      };
    case 'terrain':
      // Random sample points; heights are added by the caller from a terrain model.
      return { points: Array.from({ length: n }, () => round({ x: 20 + r() * (W - 40), y: 20 + r() * (H - 40) })), constraints: [] };
    case 'polygon': {
      // Random star-shaped polygon, with its boundary as constraints.
      // Star-shaped (vertices in increasing angle around the centre), so always simple with exact
      // coordinates. Rounding to whole units is only safe while neighbours are well apart.
      const m = Math.max(3, n);
      const snap = m <= 150 ? round : (p: Point) => p;
      const points = Array.from({ length: m }, (_, k) => {
        const t = ((k + 0.1 + 0.8 * r()) * 2 * Math.PI) / m, rad = 120 + r() * 260;
        return snap({ x: W / 2 + Math.cos(t) * rad, y: H / 2 + Math.sin(t) * rad });
      });
      return { points, constraints: points.map((_, k): Edge => (k < (k + 1) % m ? [k, (k + 1) % m] : [(k + 1) % m, k])) };
    }
  }
}
