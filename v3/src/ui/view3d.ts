/**
 * 3D view of the triangulated surface: an orthographic camera orbiting the
 * terrain, drawn with the painter's algorithm (far triangles first) and
 * Lambertian hill-shading. Plain canvas 2D – no WebGL needed at these sizes.
 *
 * The camera can be animated: `rise` lifts the terrain from flat (0) to full
 * height (1) and `pitch` tilts from straight down, which together give a smooth
 * transition from the 2D map; `spin` turns it like a turntable.
 */

import { hillshade, triangleNormal } from '../analysis/terrain.ts';
import type { Edge, Point, Triangle } from '../geometry/types.ts';
import type { DocState } from './model.ts';
import { mix } from './shading.ts';

export const DEFAULT_PITCH = 55;

export class Camera3D {
  yaw = -35; // degrees
  pitch = DEFAULT_PITCH; // 0 = straight down, 90 = from the side
  zoom = 1;
  exaggeration = 1.5;
  /** 0 = flat (as in 2D) … 1 = full height; animated on entering / leaving 3D. */
  rise = 1;
  width = 800;
  height = 600;

  orbit(dx: number, dy: number): void {
    this.yaw = (this.yaw - dx * 0.4) % 360;
    this.pitch = Math.max(0, Math.min(88, this.pitch + dy * 0.3));
  }
}

/** What to draw: the triangles of the surface and their colours, plus overlays. */
export interface Scene3D {
  readonly triangles: readonly Triangle[];
  /** Base colour per triangle (same order), or null for the neutral surface colour. */
  readonly fills: readonly (string | null)[] | null;
  /** Polylines/edges drawn on the surface, in order (later on top). */
  readonly lines: readonly { edges: readonly Edge[]; color: string; width: number; dashed?: boolean }[];
  /** A vertex to ring (e.g. the point being inserted). */
  readonly focus?: number | null;
  /** Vertices drawn faded (not yet inserted). */
  readonly faded?: ReadonlySet<number> | null;
}

export function draw3D(ctx: CanvasRenderingContext2D, cam: Camera3D, doc: DocState, scene: Scene3D): void {
  const P = doc.points;
  const H = doc.heights ?? P.map(() => 0);
  ctx.fillStyle = '#f4f2ed';
  ctx.fillRect(0, 0, cam.width, cam.height);
  if (!P.length) return;

  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  P.forEach((p, i) => {
    x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x);
    y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
    z0 = Math.min(z0, H[i]!); z1 = Math.max(z1, H[i]!);
  });
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
  const span = Math.max(x1 - x0, y1 - y0, 1);
  const scale = (Math.min(cam.width, cam.height) * 0.85 * cam.zoom) / span;
  const yaw = (cam.yaw * Math.PI) / 180, pitch = (cam.pitch * Math.PI) / 180;
  const cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const zScale = cam.exaggeration * cam.rise;

  const proj = P.map((p, i) => {
    const X = p.x - cx, Y = p.y - cy, Z = (H[i]! - cz) * zScale;
    const X1 = X * cyw - Y * syw, Y1 = X * syw + Y * cyw;
    return { x: cam.width / 2 + X1 * scale, y: cam.height / 2 - (Y1 * cp + Z * sp) * scale, depth: -Y1 * sp + Z * cp };
  });

  // Painter's algorithm: farthest (smallest depth) first.
  const tris = scene.triangles;
  const depth = tris.map((t) => proj[t[0]]!.depth + proj[t[1]]!.depth + proj[t[2]]!.depth);
  const order = tris.map((_, i) => i).sort((a, b) => depth[a]! - depth[b]!);
  const exag = Math.max(zScale, 1e-6);
  ctx.lineJoin = 'round';
  for (const i of order) {
    const t = tris[i]!;
    const shade = hillshade(triangleNormal(P, H, t, exag));
    const color = mix(scene.fills?.[i] ?? '#dfe3ea', 0.5 + 0.55 * shade);
    const [a, b, c] = [proj[t[0]]!, proj[t[1]]!, proj[t[2]]!];
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(40, 50, 70, 0.35)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  for (const line of scene.lines) {
    if (!line.edges.length) continue;
    ctx.strokeStyle = line.color;
    ctx.lineWidth = line.width;
    ctx.setLineDash(line.dashed ? [6, 4] : []);
    ctx.beginPath();
    for (const [a, b] of line.edges) {
      ctx.moveTo(proj[a]!.x, proj[a]!.y);
      ctx.lineTo(proj[b]!.x, proj[b]!.y);
    }
    ctx.stroke();
  }
  ctx.setLineDash([]);

  if (P.length <= 2000) {
    const r = P.length > 300 ? 1.5 : 2.5;
    proj.forEach((p, i) => {
      ctx.fillStyle = scene.faded?.has(i) ? 'rgba(29, 36, 51, 0.22)' : '#1d2433';
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, 2 * Math.PI);
      ctx.fill();
    });
  }
  if (scene.focus !== null && scene.focus !== undefined && proj[scene.focus]) {
    const f = proj[scene.focus]!;
    ctx.strokeStyle = '#e67e22';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 9, 0, 2 * Math.PI);
    ctx.stroke();
  }
  if (!tris.length && !scene.lines.some((l) => l.edges.length)) {
    ctx.fillStyle = '#6b7280';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('No triangles to show in 3D.', 16, 24);
  }
}

/** Ease in-out (cubic) for camera transitions. */
export function ease(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}
