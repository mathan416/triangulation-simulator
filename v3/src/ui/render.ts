import type { Edge, Point, Triangle } from '../geometry/types.ts';
import type { ComputeResult, Frame } from './compute.ts';
import type { DocState } from './model.ts';
import type { VoronoiEdge } from '../analysis/voronoi.ts';
import type { ContourSegment } from '../analysis/terrain.ts';
import type { Legend, Shading } from './shading.ts';

/** World (y up) ↔ screen (CSS pixels, y down). */
export class Camera {
  cx = 500;
  cy = 400;
  scale = 1;
  width = 800;
  height = 600;

  toScreen(p: Point): { x: number; y: number } {
    return { x: (p.x - this.cx) * this.scale + this.width / 2, y: this.height / 2 - (p.y - this.cy) * this.scale };
  }
  toWorld(x: number, y: number): Point {
    return { x: (x - this.width / 2) / this.scale + this.cx, y: (this.height / 2 - y) / this.scale + this.cy };
  }
  /** Zoom by `factor` keeping the world point under (sx, sy) fixed. */
  zoomAt(sx: number, sy: number, factor: number): void {
    const before = this.toWorld(sx, sy);
    this.scale = Math.min(1e4, Math.max(1e-4, this.scale * factor));
    const after = this.toWorld(sx, sy);
    this.cx += before.x - after.x;
    this.cy += before.y - after.y;
  }
  panBy(dx: number, dy: number): void {
    this.cx -= dx / this.scale;
    this.cy += dy / this.scale;
  }
  fit(points: readonly Point[], margin = 40): void {
    if (!points.length) {
      this.cx = 500;
      this.cy = 400;
      this.scale = Math.min(this.width / 1100, this.height / 900);
      return;
    }
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of points) {
      x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x);
      y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
    }
    const w = Math.max(x1 - x0, 1e-9), h = Math.max(y1 - y0, 1e-9);
    this.cx = (x0 + x1) / 2;
    this.cy = (y0 + y1) / 2;
    this.scale = Math.min((this.width - 2 * margin) / w, (this.height - 2 * margin) / h);
    if (!Number.isFinite(this.scale) || this.scale <= 0) this.scale = 1;
  }
}

export interface Overlay {
  hoverPoint: number | null;
  hoverTriangle: Triangle | null;
  showCircumcircle: boolean;
  showLabels: boolean;
  /** Constraint polyline being drawn: last point and cursor. */
  chainFrom: number | null;
  cursor: Point | null;
  pathSource: number | null;
  path: number[];
  /** True while the path follows the cursor (start chosen, end not yet clicked). */
  pathPreview: boolean;
  /** Text box drawn next to the path's end point. */
  pathLabel: { at: number; lines: string[]; bad: boolean } | null;
  /** End point that cannot be reached from pathSource (drawn as a red dashed segment). */
  unreachable: number | null;
  worstPair: readonly [number, number] | null;
  /** Shortest path along edges between the worst pair, and its label lines. */
  worstPath: number[];
  worstLabel: string[] | null;
  frame: Frame | null;
  voronoi: readonly VoronoiEdge[] | null;
  shading: Shading | null;
  contours: { segments: ContourSegment[]; interval: number } | null;
}

export const COLORS = {
  background: '#fbfaf7',
  grid: '#eeebe4',
  edge: '#5b6b82',
  constraint: '#1f8a4c',
  point: '#1d2433',
  duplicate: '#c0392b',
  hover: '#e67e22',
  path: '#c2255c',
  worst: '#8e44ad',
  removed: 'rgba(214, 69, 65, 0.28)',
  added: 'rgba(39, 174, 96, 0.28)',
  ear: 'rgba(52, 152, 219, 0.35)',
  candidateOk: '#27ae60',
  candidateBad: '#d64541',
  circle: 'rgba(230, 126, 34, 0.8)',
  polygon: 'rgba(29, 36, 51, 0.35)',
  voronoi: 'rgba(17, 138, 178, 0.85)',
  divider: 'rgba(142, 68, 173, 0.7)',
};

export function draw(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  doc: DocState,
  result: ComputeResult,
  ov: Overlay,
): void {
  const { points } = doc;
  const S = (i: number) => cam.toScreen(points[i]!);
  ctx.fillStyle = COLORS.background;
  ctx.fillRect(0, 0, cam.width, cam.height);
  drawGrid(ctx, cam);

  const frame = ov.frame;

  // Shading (measurement colours), under everything else
  if (ov.shading && !frame) {
    for (const c of ov.shading.cells ?? []) {
      ctx.fillStyle = c.color;
      ctx.beginPath();
      c.poly.forEach((p, k) => {
        const s = cam.toScreen(p);
        if (k) ctx.lineTo(s.x, s.y);
        else ctx.moveTo(s.x, s.y);
      });
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    const fills = ov.shading.triangleFill;
    if (fills) {
      result.triangles.forEach((t, i) => {
        const f = fills[i];
        if (!f) return;
        ctx.fillStyle = f;
        fillTriangle(ctx, S, t);
        // Hairline in the same colour hides anti-aliasing seams between neighbours.
        ctx.strokeStyle = f;
        ctx.lineWidth = 0.6;
        ctx.stroke();
      });
    }
  }

  // Contour lines (terrain)
  if (ov.contours && !frame) {
    const major = ov.contours.interval * 5;
    // Drawn after the edges (below) so they read on top; here we only remember them.
    void major;
  }

  // Filled triangles (animation)
  for (const f of frame?.fills ?? []) {
    ctx.fillStyle = COLORS[f.role];
    fillTriangle(ctx, S, f.tri);
  }

  // Polygon outline for ear clipping
  if (doc.method === 'ear-clipping' && points.length >= 2) {
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = COLORS.polygon;
    ctx.lineWidth = 1;
    ctx.beginPath();
    points.forEach((_, i) => {
      const s = S(i);
      if (i) ctx.lineTo(s.x, s.y);
      else ctx.moveTo(s.x, s.y);
    });
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Voronoi diagram (under the triangulation)
  if (ov.voronoi && !frame) {
    const reach = Math.hypot(cam.width, cam.height) / cam.scale * 2;
    ctx.strokeStyle = COLORS.voronoi;
    ctx.lineWidth = 1.25;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    for (const e of ov.voronoi) {
      const a = cam.toScreen(e.from);
      const end = e.to ?? { x: e.from.x + e.direction!.x * reach, y: e.from.y + e.direction!.y * reach };
      const b = cam.toScreen(end);
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Dividing line (divide and conquer animation)
  if (frame?.divider !== undefined) {
    const x = cam.toScreen({ x: frame.divider, y: 0 }).x;
    ctx.strokeStyle = COLORS.divider;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, cam.height);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Edges: animation frame or final result. Over shading they step back so the colours carry the picture.
  const edges = frame ? frame.edges.slice(0, frame.edgeCount ?? frame.edges.length) : result.edges;
  const shaded = !frame && !!(ov.shading?.triangleFill || ov.shading?.cells);
  ctx.strokeStyle = shaded ? (points.length > 150 ? 'rgba(29, 36, 51, 0.16)' : 'rgba(29, 36, 51, 0.35)') : COLORS.edge;
  ctx.lineWidth = 1;
  strokeEdges(ctx, S, edges);

  // Contour lines on top of the surface: a light halo under a dark line reads on light and dark tints.
  if (ov.contours && !frame) {
    const major = ov.contours.interval * 5;
    const isMajor = (level: number) => Math.abs(level / major - Math.round(level / major)) < 1e-9;
    for (const pass of ['halo', 'line'] as const) {
      for (const heavy of [false, true]) {
        ctx.strokeStyle = pass === 'halo' ? 'rgba(255, 250, 240, 0.28)' : heavy ? 'rgba(45, 25, 10, 0.95)' : 'rgba(45, 25, 10, 0.7)';
        ctx.lineWidth = (heavy ? 1.7 : 1) + (pass === 'halo' ? 1.2 : 0);
        ctx.beginPath();
        for (const seg of ov.contours.segments) {
          if (isMajor(seg.level) !== heavy) continue;
          const a = cam.toScreen(seg.a), b = cam.toScreen(seg.b);
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
        }
        ctx.stroke();
      }
    }
  }

  // Edges that only this method has (difference shading)
  if (ov.shading?.ownEdges && !frame && ov.shading.ownEdges.edges.length) {
    ctx.strokeStyle = ov.shading.ownEdges.color;
    ctx.lineWidth = 2.5;
    strokeEdges(ctx, S, ov.shading.ownEdges.edges);
  }

  // Edges that only the compared method has (difference shading)
  if (ov.shading?.extraEdges && !frame) {
    ctx.strokeStyle = ov.shading.extraEdges.color;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    strokeEdges(ctx, S, ov.shading.extraEdges.edges);
    ctx.setLineDash([]);
  }

  // Constraints
  ctx.strokeStyle = COLORS.constraint;
  ctx.lineWidth = 3;
  strokeEdges(ctx, S, doc.constraints);

  // Edges being removed at this step (animation)
  if (frame?.removedEdges?.length) {
    ctx.strokeStyle = COLORS.candidateBad;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([5, 4]);
    strokeEdges(ctx, S, frame.removedEdges);
    ctx.setLineDash([]);
  }

  // Candidate edge (animation)
  if (frame?.candidate) {
    ctx.strokeStyle = frame.candidate.accepted ? COLORS.candidateOk : COLORS.candidateBad;
    ctx.lineWidth = 3;
    ctx.setLineDash(frame.candidate.accepted ? [] : [6, 4]);
    strokeEdges(ctx, S, [frame.candidate.edge]);
    ctx.setLineDash([]);
  }

  // Circumcircle: the one an animation step refers to, or the hovered triangle's
  const circleTri = frame ? frame.circle : ov.showCircumcircle ? ov.hoverTriangle : null;
  if (circleTri) {
    const c = circumcircle(points, circleTri);
    if (c) {
      const s = cam.toScreen(c.centre);
      ctx.fillStyle = 'rgba(230, 126, 34, 0.12)';
      if (!frame) fillTriangle(ctx, S, circleTri);
      ctx.strokeStyle = COLORS.circle;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(s.x, s.y, c.radius * cam.scale, 0, 2 * Math.PI);
      ctx.stroke();
      ctx.fillStyle = COLORS.circle;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 2.5, 0, 2 * Math.PI);
      ctx.fill();
    }
  }

  // Worst dilation pair: its detour along edges (solid) vs the straight line (dashed)
  if (ov.worstPair && !frame && points[ov.worstPair[0]] && points[ov.worstPair[1]]) {
    const [a, b] = ov.worstPair;
    if (ov.worstPath.length > 1) {
      ctx.strokeStyle = COLORS.worst;
      ctx.lineWidth = 4;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ov.worstPath.forEach((v, k) => {
        const s = S(v);
        if (k) ctx.lineTo(s.x, s.y);
        else ctx.moveTo(s.x, s.y);
      });
      ctx.stroke();
    }
    ctx.strokeStyle = COLORS.worst;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    strokeEdges(ctx, S, [[a, b]]);
    ctx.setLineDash([]);
  }

  // Shortest path
  if (ov.unreachable !== null && ov.pathSource !== null && !frame && points[ov.unreachable] && points[ov.pathSource]) {
    ctx.strokeStyle = COLORS.candidateBad;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    strokeEdges(ctx, S, [[ov.pathSource, ov.unreachable]]);
    ctx.setLineDash([]);
  }
  if (ov.path.length > 1 && !frame) {
    ctx.strokeStyle = COLORS.path;
    ctx.globalAlpha = ov.pathPreview ? 0.55 : 1;
    ctx.lineWidth = ov.pathPreview ? 3 : 4.5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ov.path.forEach((v, k) => {
      const s = S(v);
      if (k) ctx.lineTo(s.x, s.y);
      else ctx.moveTo(s.x, s.y);
    });
    ctx.stroke();
    const [a, b] = [ov.path[0]!, ov.path.at(-1)!];
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.5;
    strokeEdges(ctx, S, [[a, b]]);
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }

  // Rubber band while drawing constraints
  if (ov.chainFrom !== null && ov.cursor) {
    const a = S(ov.chainFrom), b = cam.toScreen(ov.cursor);
    ctx.strokeStyle = COLORS.constraint;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Points
  const dup = new Set(result.duplicates);
  const radius = points.length > 2000 ? 1.5 : points.length > 300 ? 2.5 : 3.5;
  points.forEach((p, i) => {
    const s = cam.toScreen(p);
    if (s.x < -10 || s.y < -10 || s.x > cam.width + 10 || s.y > cam.height + 10) return;
    const faded = frame?.inserted && !frame.inserted.has(i);
    ctx.fillStyle = dup.has(i) ? COLORS.duplicate : faded ? 'rgba(29,36,51,0.25)' : COLORS.point;
    ctx.beginPath();
    ctx.arc(s.x, s.y, radius, 0, 2 * Math.PI);
    ctx.fill();
  });

  const ring = (i: number | null | undefined, color: string, r = 7) => {
    if (i === null || i === undefined || !points[i]) return;
    const s = S(i);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r, 0, 2 * Math.PI);
    ctx.stroke();
  };
  ring(frame?.focus, COLORS.hover, 9);
  ring(ov.pathSource, COLORS.path, 8);
  if (ov.path.length) ring(ov.path.at(-1), COLORS.path, 8);
  ring(ov.chainFrom, COLORS.constraint, 8);
  if (ov.worstPair && !frame) {
    ring(ov.worstPair[0], COLORS.worst, 8);
    ring(ov.worstPair[1], COLORS.worst, 8);
  }
  ring(ov.hoverPoint, COLORS.hover);

  if (ov.worstPair && ov.worstLabel && !frame && points[ov.worstPair[1]]) {
    drawLabel(ctx, cam, S(ov.worstPair[1]), ov.worstLabel, false, COLORS.worst);
  }
  if (ov.pathLabel && !frame && points[ov.pathLabel.at]) drawLabel(ctx, cam, S(ov.pathLabel.at), ov.pathLabel.lines, ov.pathLabel.bad);

  if (ov.shading?.legend && !frame) drawLegend(ctx, cam, ov.shading.legend);

  if (ov.showLabels && points.length <= 400) {
    ctx.fillStyle = '#3d4657';
    ctx.font = '11px ui-monospace, Menlo, monospace';
    points.forEach((_, i) => {
      const s = S(i);
      ctx.fillText(String(i), s.x + 6, s.y - 6);
    });
  }
}

/** Legend panel, bottom-left. Text stays in text ink; colour only on the swatches and ramp. */
export function drawLegend(ctx: CanvasRenderingContext2D, cam: { width: number; height: number }, legend: Legend): void {
  ctx.font = '12px system-ui, -apple-system, sans-serif';
  const pad = 10, lh = 17, rampW = 180, rampH = 10;
  const texts = [...(legend.swatches ?? []).map((s) => '      ' + s.label), legend.note ?? ''];
  let w = Math.max(rampW + 2 * pad, ...texts.map((t) => ctx.measureText(t).width + 2 * pad));
  ctx.font = '600 12px system-ui, -apple-system, sans-serif';
  w = Math.max(w, ctx.measureText(legend.title).width + 2 * pad);
  ctx.font = '12px system-ui, -apple-system, sans-serif';
  let h = pad + lh;
  if (legend.ramp) h += rampH + lh + 4;
  h += (legend.swatches?.length ?? 0) * lh;
  if (legend.note) h += lh;
  h += pad - 4;
  w = Math.min(w, cam.width - 24);
  const x = 12, y = cam.height - h - 52;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.strokeStyle = '#d9d4c9';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 7);
  ctx.fill();
  ctx.stroke();
  let cy = y + pad + 11;
  ctx.fillStyle = '#1d2433';
  ctx.font = '600 12px system-ui, -apple-system, sans-serif';
  ctx.fillText(legend.title, x + pad, cy);
  ctx.font = '12px system-ui, -apple-system, sans-serif';
  if (legend.ramp) {
    cy += 8;
    const g = ctx.createLinearGradient(x + pad, 0, x + pad + rampW, 0);
    legend.ramp.colors.forEach((c, i) => g.addColorStop(i / (legend.ramp!.colors.length - 1), c));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(x + pad, cy, rampW, rampH, 3);
    ctx.fill();
    cy += rampH + 14;
    ctx.fillStyle = '#3d4657';
    ctx.fillText(legend.ramp.from, x + pad, cy);
    const tw = ctx.measureText(legend.ramp.to).width;
    ctx.fillText(legend.ramp.to, x + pad + rampW - tw, cy);
  }
  for (const s of legend.swatches ?? []) {
    cy += lh;
    if (s.dashed) {
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 3]);
      ctx.beginPath();
      ctx.moveTo(x + pad, cy - 4);
      ctx.lineTo(x + pad + 22, cy - 4);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.roundRect(x + pad, cy - 10, 22, 11, 3);
      ctx.fill();
    }
    ctx.fillStyle = '#1d2433';
    ctx.fillText(s.label, x + pad + 30, cy);
  }
  if (legend.note) {
    cy += lh;
    ctx.fillStyle = '#6b7280';
    ctx.fillText(legend.note, x + pad, cy);
  }
}

function drawLabel(ctx: CanvasRenderingContext2D, cam: Camera, at: { x: number; y: number }, lines: string[], bad: boolean, color: string = COLORS.path): void {
  ctx.font = '12px system-ui, -apple-system, sans-serif';
  const pad = 7, lh = 16;
  const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 2 * pad;
  const h = lines.length * lh + 2 * pad - 4;
  // Prefer up-right of the point; flip to stay on screen.
  let x = at.x + 14, y = at.y - h - 10;
  if (x + w > cam.width - 8) x = at.x - w - 14;
  if (y < 8) y = at.y + 14;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.strokeStyle = bad ? COLORS.candidateBad : color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#1d2433';
  lines.forEach((l, k) => ctx.fillText(l, x + pad, y + pad + 9 + k * lh));
}

function drawGrid(ctx: CanvasRenderingContext2D, cam: Camera): void {
  // Grid spacing: a power of ten giving 40–400 px between lines.
  let step = 10 ** Math.floor(Math.log10(100 / cam.scale));
  if (step * cam.scale < 40) step *= 5;
  const tl = cam.toWorld(0, 0), br = cam.toWorld(cam.width, cam.height);
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = Math.ceil(tl.x / step) * step; x <= br.x; x += step) {
    const s = cam.toScreen({ x, y: 0 }).x;
    ctx.moveTo(Math.round(s) + 0.5, 0);
    ctx.lineTo(Math.round(s) + 0.5, cam.height);
  }
  for (let y = Math.ceil(br.y / step) * step; y <= tl.y; y += step) {
    const s = cam.toScreen({ x: 0, y }).y;
    ctx.moveTo(0, Math.round(s) + 0.5);
    ctx.lineTo(cam.width, Math.round(s) + 0.5);
  }
  ctx.stroke();
}

function strokeEdges(ctx: CanvasRenderingContext2D, S: (i: number) => { x: number; y: number }, edges: readonly Edge[]): void {
  ctx.beginPath();
  for (const [a, b] of edges) {
    const p = S(a), q = S(b);
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(q.x, q.y);
  }
  ctx.stroke();
}

function fillTriangle(ctx: CanvasRenderingContext2D, S: (i: number) => { x: number; y: number }, t: Triangle): void {
  const [a, b, c] = [S(t[0]), S(t[1]), S(t[2])];
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.closePath();
  ctx.fill();
}

/** Circumcircle for display only (floating point, relative to the first vertex for accuracy). */
export function circumcircle(points: readonly Point[], t: Triangle): { centre: Point; radius: number } | null {
  const a = points[t[0]], b = points[t[1]], c = points[t[2]];
  if (!a || !b || !c) return null;
  const bx = b.x - a.x, by = b.y - a.y, cx = c.x - a.x, cy = c.y - a.y;
  const d = 2 * (bx * cy - by * cx);
  if (d === 0) return null;
  const b2 = bx * bx + by * by, c2 = cx * cx + cy * cy;
  const ux = (cy * b2 - by * c2) / d, uy = (bx * c2 - cx * b2) / d;
  return { centre: { x: a.x + ux, y: a.y + uy }, radius: Math.hypot(ux, uy) };
}

/** Index of the triangle containing p, or -1 (floating point; display only). */
export function triangleAt(points: readonly Point[], triangles: readonly Triangle[], p: Point): number {
  const side = (a: Point, b: Point) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
  return triangles.findIndex(([i, j, k]) => {
    const a = points[i]!, b = points[j]!, c = points[k]!;
    return side(a, b) >= 0 && side(b, c) >= 0 && side(c, a) >= 0;
  });
}

/** SVG export of the current state (y flipped so it looks like the screen). */
export function toSvg(doc: DocState, result: ComputeResult, path: number[]): string {
  const { points } = doc;
  if (!points.length) return '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>';
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of points) {
    x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x);
    y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
  }
  const pad = Math.max(x1 - x0, y1 - y0, 1) * 0.04;
  const W = x1 - x0 + 2 * pad, H = y1 - y0 + 2 * pad;
  const unit = Math.max(W, H) / 800;
  const X = (p: Point) => (p.x - x0 + pad).toFixed(3);
  const Y = (p: Point) => (y1 + pad - p.y).toFixed(3);
  const line = ([a, b]: Edge) => `<line x1="${X(points[a]!)}" y1="${Y(points[a]!)}" x2="${X(points[b]!)}" y2="${Y(points[b]!)}"/>`;
  const out = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W.toFixed(3)} ${H.toFixed(3)}" width="${(W / unit).toFixed(0)}" height="${(H / unit).toFixed(0)}">`,
    `<rect width="100%" height="100%" fill="${COLORS.background}"/>`,
    `<g stroke="${COLORS.edge}" stroke-width="${unit}" stroke-linecap="round">${result.edges.map(line).join('')}</g>`,
    `<g stroke="${COLORS.constraint}" stroke-width="${3 * unit}" stroke-linecap="round">${doc.constraints.map(line).join('')}</g>`,
  ];
  if (path.length > 1) {
    const pts = path.map((v) => `${X(points[v]!)},${Y(points[v]!)}`).join(' ');
    out.push(`<polyline points="${pts}" fill="none" stroke="${COLORS.path}" stroke-width="${4 * unit}" stroke-linejoin="round"/>`);
  }
  out.push(`<g fill="${COLORS.point}">${points.map((p) => `<circle cx="${X(p)}" cy="${Y(p)}" r="${3 * unit}"/>`).join('')}</g>`, '</svg>');
  return out.join('\n');
}
