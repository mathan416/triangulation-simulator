/**
 * 3D view of the triangulated surface: an orthographic camera orbiting the
 * terrain, drawn with the painter's algorithm (far triangles first) and
 * Lambertian hill-shading. Plain canvas 2D – no WebGL needed at these sizes.
 */

import { hillshade, triangleNormal } from '../analysis/terrain.ts';
import type { Edge, Point } from '../geometry/types.ts';
import type { ComputeResult } from './compute.ts';
import type { DocState } from './model.ts';
import { mix } from './shading.ts';

export class Camera3D {
  yaw = -35; // degrees
  pitch = 55; // 0 = straight down, 90 = from the side
  zoom = 1;
  exaggeration = 1.5;
  width = 800;
  height = 600;

  orbit(dx: number, dy: number): void {
    this.yaw = (this.yaw - dx * 0.4) % 360;
    this.pitch = Math.max(0, Math.min(88, this.pitch + dy * 0.3));
  }
}

interface Projected {
  x: number;
  y: number;
  depth: number;
}

export function draw3D(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  doc: DocState,
  result: ComputeResult,
  fills: readonly (string | null)[] | null,
  path: readonly number[],
): void {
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

  const project = (p: Point, z: number): Projected => {
    const X = p.x - cx, Y = p.y - cy, Z = (z - cz) * cam.exaggeration;
    const X1 = X * cyw - Y * syw, Y1 = X * syw + Y * cyw;
    const Y2 = Y1 * cp + Z * sp;
    const depth = -Y1 * sp + Z * cp;
    return { x: cam.width / 2 + X1 * scale, y: cam.height / 2 - Y2 * scale, depth };
  };
  const proj = P.map((p, i) => project(p, H[i]!));

  // Painter's algorithm: farthest (smallest depth) first.
  const order = result.triangles.map((_, i) => i);
  const depthOf = (i: number) => {
    const t = result.triangles[i]!;
    return proj[t[0]]!.depth + proj[t[1]]!.depth + proj[t[2]]!.depth;
  };
  order.sort((a, b) => depthOf(a) - depthOf(b));

  ctx.lineJoin = 'round';
  for (const i of order) {
    const t = result.triangles[i]!;
    const shade = hillshade(triangleNormal(P, H, t, cam.exaggeration));
    const base = fills?.[i] ?? '#dfe3ea';
    const color = mix(base, 0.5 + 0.55 * shade);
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

  const polyline = (edges: readonly Edge[], color: string, width: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (const [a, b] of edges) {
      ctx.moveTo(proj[a]!.x, proj[a]!.y);
      ctx.lineTo(proj[b]!.x, proj[b]!.y);
    }
    ctx.stroke();
  };
  polyline(doc.constraints, '#1f8a4c', 3);
  if (path.length > 1) polyline(path.slice(1).map((v, k): Edge => [path[k]!, v]), '#c2255c', 4);

  if (P.length <= 2000) {
    ctx.fillStyle = '#1d2433';
    for (const p of proj) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, P.length > 300 ? 1.5 : 2.5, 0, 2 * Math.PI);
      ctx.fill();
    }
  }
  if (!result.triangles.length) {
    ctx.fillStyle = '#6b7280';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('No triangles to show in 3D.', 16, 24);
  }
}
