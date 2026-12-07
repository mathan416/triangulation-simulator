/**
 * Reader for documents saved by Triangulation Simulator v1.0 (1998).
 *
 * Two layouts exist. The March 1998 build (Triang.exe, reverse-engineered from
 * CTriangDoc::Serialize @0x404416) writes the one below. The final build (the
 * recovered source, TriangDoc.cpp 31 March 1998) writes three header words
 * (m_algorithm, m_nPenWidth, m_triPathMode) and stores constrained edges without the
 * bounding rect. readV1Document detects which one a file uses.
 *
 * March-build layout (MFC CArchive, little-endian):
 *
 *   WORD   triangulation method, m_algorithm (doc+0xFC); the final 1998 build adds a
 *          pen-width word after it, so its files differ from this March-build format
 *   WORD   mode: 1 = Triangulate, 0 = Shortest Path   (doc+0x54)
 *   CNodeArray:
 *     WORD   node counter
 *     count  CArray::WriteCount (WORD, or 0xFFFF + DWORD)
 *     count × 16 raw bytes  { vptr, int32 x, int32 y, int32 index }
 *   WORD   link count
 *   links × CLink:  WORD counter, count, 2 × 16-byte raw CNode
 *   CObList of CConstrainedLink (MFC object serialisation):
 *     count, then per object a class tag (0xFFFF + schema + name, or 0x8000|index)
 *     and the object: 4 × WORD bounding rect, then CLink data.
 *
 * v1 coordinates are MM_LOENGLISH logical units (0.01 inch) with y up, which is
 * already v2's convention, so they are used unchanged.
 */

import type { Edge, Point } from '../geometry/types.ts';
import { canonicalEdges } from '../geometry/points.ts';

export type V1Build = 'march-1998' | 'final-1998';

export interface V1Document {
  /** Which 1998 build wrote the file (detected from its layout). */
  readonly build: V1Build;
  /** The triangulation method chosen when saved (m_algorithm: 1 Delaunay, 2 constrained Delaunay, …). */
  readonly algorithm: number;
  /** Pen width (final build only). */
  readonly penWidth: number | null;
  readonly mode: 'triangulate' | 'shortest-path';
  readonly points: Point[];
  /** Triangulation edges as indices into `points`. */
  readonly edges: Edge[];
  /** Constrained edges as indices into `points` (endpoints are added to `points` if absent). */
  readonly constraints: Edge[];
}

export class V1FormatError extends Error {
  override name = 'V1FormatError';
}

/**
 * Read a document saved by Triangulation Simulator 1.0. With `build` = 'auto' (the
 * default) both layouts are tried and the one that accounts for the whole file is used.
 */
export function readV1Document(bytes: Uint8Array, build: V1Build | 'auto' = 'auto'): V1Document {
  if (build !== 'auto') return parse(bytes, build).doc;
  const attempts: { doc: V1Document; exact: boolean }[] = [];
  let lastError: unknown = null;
  for (const b of ['march-1998', 'final-1998'] as const) {
    try {
      attempts.push(parse(bytes, b));
    } catch (e) {
      lastError = e;
    }
  }
  const exact = attempts.find((a) => a.exact);
  if (exact) return exact.doc;
  if (attempts[0]) return attempts[0].doc;
  throw lastError instanceof Error ? lastError : new V1FormatError('not a Triangulation Simulator 1.0 document');
}

function parse(bytes: Uint8Array, build: V1Build): { doc: V1Document; exact: boolean } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let off = 0;
  const need = (k: number) => {
    if (off + k > bytes.byteLength) throw new V1FormatError(`unexpected end of file at byte ${off}`);
  };
  const word = () => (need(2), (off += 2), view.getUint16(off - 2, true));
  const dword = () => (need(4), (off += 4), view.getUint32(off - 4, true));
  const count = () => {
    const w = word();
    return w === 0xffff ? dword() : w;
  };
  const rawNode = (): Point => {
    need(16);
    const x = view.getInt32(off + 4, true);
    const y = view.getInt32(off + 8, true);
    off += 16;
    return { x, y };
  };
  const nodeArray = (): Point[] => {
    word(); // CNodeArray array ID / counter (not needed)
    const n = count();
    if (n > (bytes.byteLength - off) / 16) throw new V1FormatError('node count exceeds the file');
    return Array.from({ length: n }, rawNode);
  };

  const algorithm = word();
  const penWidth = build === 'final-1998' ? word() : null;
  const modeWord = word();
  const points = nodeArray();

  const indexOf = new Map<string, number>();
  points.forEach((p, i) => {
    const key = `${p.x},${p.y}`;
    if (!indexOf.has(key)) indexOf.set(key, i);
  });
  const lookup = (p: Point): number => {
    const key = `${p.x},${p.y}`;
    let i = indexOf.get(key);
    if (i === undefined) {
      i = points.length;
      points.push(p);
      indexOf.set(key, i);
    }
    return i;
  };

  const linkEnds = (): [number, number] | null => {
    const ends = nodeArray();
    return ends.length === 2 ? [lookup(ends[0]!), lookup(ends[1]!)] : null;
  };

  const linkCount = word();
  const rawEdges: [number, number][] = [];
  for (let k = 0; k < linkCount; k++) {
    const e = linkEnds();
    if (e && e[0] !== e[1]) rawEdges.push(e);
  }

  // CObList of CConstrainedLink, MFC object archive format.
  const rawConstraints: [number, number][] = [];
  if (off < bytes.byteLength) {
    const n = count();
    let mapCount = 1; // MFC's load map starts at index 1
    const classes = new Map<number, string>();
    for (let k = 0; k < n; k++) {
      const tag = word();
      if (tag === 0) continue; // null object
      if (tag === 0xffff) {
        word(); // schema
        const len = word();
        need(len);
        const name = new TextDecoder('latin1').decode(bytes.subarray(off, off + len));
        off += len;
        if (name !== 'CConstrainedLink') throw new V1FormatError(`unexpected class ${JSON.stringify(name)}`);
        classes.set(mapCount++, name);
      } else if (tag & 0x8000) {
        if (!classes.has(tag & 0x7fff)) throw new V1FormatError(`unknown class index ${tag & 0x7fff}`);
      } else {
        continue; // back-reference to an object already read
      }
      mapCount++; // the object itself
      if (build === 'march-1998') for (let r = 0; r < 4; r++) word(); // bounding rect (unused)
      const e = linkEnds();
      if (e && e[0] !== e[1]) rawConstraints.push(e);
    }
  }

  return {
    exact: off === bytes.byteLength,
    doc: {
      build,
      algorithm,
      penWidth,
      mode: modeWord === 0 ? 'shortest-path' : 'triangulate',
      points,
      edges: canonicalEdges(rawEdges),
      constraints: canonicalEdges(rawConstraints),
    },
  };
}
