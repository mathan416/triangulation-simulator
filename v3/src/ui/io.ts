import type { Edge, Point } from '../geometry/types.ts';
import { readV1Document } from '../io/v1-format.ts';
import { TERRAINS, type TerrainKind } from '../analysis/terrain.ts';
import { METHODS, type DocState, type Method } from './model.ts';

const FORMAT = 'triangulation-simulator';

export function toJson(doc: DocState): string {
  return JSON.stringify(
    {
      format: FORMAT,
      version: 2,
      method: doc.method,
      insideOnly: doc.insideOnly,
      points: doc.points.map((p) => [p.x, p.y]),
      constraints: doc.constraints,
      ...(doc.heights ? { heights: doc.heights } : {}),
      ...(doc.terrain ? { terrain: doc.terrain } : {}),
    },
    null,
    1,
  );
}

/** Parse a v2 JSON document or, failing that, a v1 (1998) binary document. */
export function parseDocument(bytes: Uint8Array): { doc: DocState; note: string } {
  const text = new TextDecoder().decode(bytes);
  if (text.trimStart().startsWith('{')) {
    const data = JSON.parse(text) as Record<string, unknown>;
    if (data['format'] !== FORMAT) throw new Error('This JSON file is not a Triangulation Simulator document.');
    const points = (data['points'] as unknown[]).map((p): Point => {
      const [x, y] = p as [number, number];
      if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error('Invalid point in document.');
      return { x, y };
    });
    const constraints = ((data['constraints'] as unknown[]) ?? []).map((e): Edge => {
      const [a, b] = e as [number, number];
      if (!(a in points) || !(b in points)) throw new Error('Constraint refers to a missing point.');
      return a < b ? [a, b] : [b, a];
    });
    const method = METHODS.some((m) => m.id === data['method']) ? (data['method'] as Method) : 'delaunay-dc';
    let heights: number[] | null = null;
    if (Array.isArray(data['heights'])) {
      heights = (data['heights'] as unknown[]).map(Number);
      if (heights.length !== points.length || !heights.every(Number.isFinite)) throw new Error('Heights do not match the points.');
    }
    const t = data['terrain'] as { kind?: unknown; seed?: unknown } | undefined;
    const terrain = heights && t && TERRAINS.some((k) => k.id === t.kind) && Number.isFinite(t.seed)
      ? { kind: t.kind as TerrainKind, seed: Number(t.seed) } : null;
    return {
      doc: { points, constraints, method, insideOnly: data['insideOnly'] === true, heights, terrain },
      note: `Opened ${points.length} points${heights ? ' with heights' : ''}.`,
    };
  }
  const v1 = readV1Document(bytes);
  return {
    doc: { points: v1.points, constraints: v1.constraints, method: v1.constraints.length ? 'cdt' : 'delaunay-dc', insideOnly: false, heights: null, terrain: null },
    note: `Imported a 1998 document (${v1.build === 'final-1998' ? 'final build' : 'March build'}): ${v1.points.length} points, ${v1.edges.length} saved edges, ${v1.constraints.length} constraints. Re-triangulated with v3.`,
  };
}

export function download(name: string, data: BlobPart, type: string): void {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
