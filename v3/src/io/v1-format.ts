/**
 * Reader for documents saved by Triangulation Simulator v1.0 (1998).
 *
 * Layout (MFC CArchive, little-endian), reverse-engineered from
 * CTriangDoc::Serialize @0x404416:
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

export interface V1Document {
  readonly version: number;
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

export function readV1Document(bytes: Uint8Array): V1Document {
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
    word(); // CNodeArray::m_nCount (an insertion counter, not reliable)
    const n = count();
    return Array.from({ length: n }, rawNode);
  };

  const version = word();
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
        classes.set(mapCount++, name);
      } else if (tag & 0x8000) {
        if (!classes.has(tag & 0x7fff)) throw new V1FormatError(`unknown class index ${tag & 0x7fff}`);
      } else {
        continue; // back-reference to an object already read
      }
      mapCount++; // the object itself
      for (let r = 0; r < 4; r++) word(); // bounding rect (unused by v1)
      const e = linkEnds();
      if (e && e[0] !== e[1]) rawConstraints.push(e);
    }
  }

  return {
    version,
    mode: modeWord === 0 ? 'shortest-path' : 'triangulate',
    points,
    edges: canonicalEdges(rawEdges),
    constraints: canonicalEdges(rawConstraints),
  };
}
