import { dijkstra, pathFromTree, type DilationReport, type ShortestPathTree } from '../analysis/paths.ts';
import { edgesConflict } from '../geometry/segments.ts';
import { voronoiEdges } from '../analysis/voronoi.ts';
import { delaunayDivideAndConquer } from '../triangulation/delaunay-divide-conquer.ts';
import type { Point, Triangle } from '../geometry/types.ts';
import { animationSupport, compute, dilation, friendlyError, recordAnimation, type ComputeResult, type Frame } from './compute.ts';
import { download, parseDocument, toJson } from './io.ts';
import {
  addConstraint, addPoint, applyTerrain, deleteConstraint, deletePoint, emptyDoc, generate, History, METHODS, movePoint, removeTerrain,
  type DocState, type Generator, type Method,
} from './model.ts';
import { Camera, draw, drawLegend, toSvg, triangleAt, type Overlay } from './render.ts';
import { computeContours, computeShading, ORANGE, rampColor, SHADE_MODES, type ShadeMode } from './shading.ts';
import { Camera3D, DEFAULT_PITCH, draw3D, ease, type Scene3D } from './view3d.ts';
import { facesOfPlanarGraph } from '../triangulation/faces.ts';
import { TERRAINS, type TerrainKind } from '../analysis/terrain.ts';

type Tool = 'point' | 'constraint' | 'path';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('canvas');
const ctx = canvas.getContext('2d')!;
const cam = new Camera();

const TOOL_HINTS: Record<Tool, string> = {
  point: 'Click to add a point · drag to move · right-click or Shift-click to delete.',
  constraint: 'Click points (or empty space) to draw constrained edges. Click the first point to close a loop; right-click to finish, or right-click an edge to delete it.',
  path: 'Click a start point, then move over the others to see the shortest path along edges; click to pin it. Clicks snap to the nearest point.',
};
const AUTO_DILATION_LIMIT = 300;
const STORAGE_KEY = 'triangulation-simulator-v2';

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

const history = new History(loadAutosave() ?? { ...emptyDoc(), ...generate('uniform', 40, 1998) });
let doc = history.current;
let result: ComputeResult = compute(doc);
let dil: DilationReport | null = null;
let tool: Tool = 'point';
let showWorst = false;

const ov: Overlay = {
  hoverPoint: null, hoverTriangle: null, showCircumcircle: true, showLabels: false,
  chainFrom: null, cursor: null, pathSource: null, path: [], worstPair: null, worstPath: [], worstLabel: null, frame: null, voronoi: null,
  pathPreview: false, pathLabel: null, unreachable: null, shading: null, contours: null,
};
let shadeMode: ShadeMode = 'none';
let compareWith: Method = 'greedy';
let showContours = false;
let use3D = false;
/** Spanning ratio against the visibility graph (thesis definition) or straight lines. */
let measure: 'visibility' | 'straight' = 'visibility';
let view3D = false;
const cam3d = new Camera3D();
/** Point under the cursor while choosing a path's end (live preview). */
let pathHover: number | null = null;
/** Dijkstra tree from the current path source; reused while previewing. */
let sourceTree: ShortestPathTree | null = null;
const PATH_SNAP = 40;
/** Methods whose result always contains the constrained edges. */
const CONSTRAINT_AWARE = new Set<Method>(['cdt', 'greedy-constrained', 'cdt-1998', 'greedy-constrained-1998']);
let showVoronoi = false;
let chainStart: number | null = null;
let pathTarget: number | null = null;

const anim = { frames: [] as Frame[], index: 0, playing: false, timer: 0, error: null as string | null, steps: 0, stride: 1 };

// ---------------------------------------------------------------------------
// Updating
// ---------------------------------------------------------------------------

function commit(next: DocState, opts: { coalesce?: boolean; record?: boolean } = {}): void {
  if (opts.record === false) history.replace(next);
  else history.push(next, opts.coalesce);
  doc = history.current;
  stopAnimation();
  recompute();
  autosave();
}

function recompute(): void {
  result = compute(doc, { use3D, measure });
  ov.hoverTriangle = null;
  sourceTree = null;
  refreshVoronoi();
  dil = doc.points.length <= AUTO_DILATION_LIMIT && result.edges.length ? dilation(result) : null;
  refreshPath();
  refreshShading();
  refreshUi();
  redraw();
}

function refreshShading(): void {
  shadedSource = ov.pathSource;
  ov.shading = computeShading({ mode: shadeMode, doc, result, source: ov.pathSource, compareWith, use3D });
  ov.contours = showContours ? computeContours(doc, result.triangles) : null;
}

/** The Voronoi diagram depends only on the points: use the result if it is Delaunay, else compute one. */
function refreshVoronoi(): void {
  if (!showVoronoi) {
    ov.voronoi = null;
    return;
  }
  const isDelaunay = ['delaunay-dc', 'delaunay-bw', 'delaunay-flip'].includes(doc.method) && !result.error;
  const dt = isDelaunay ? result : delaunayDivideAndConquer(doc.points);
  ov.voronoi = voronoiEdges(doc.points, dt.triangles, dt.edges);
}

let shadedSource: number | null = null;
function refreshPath(): void {
  if (shadeMode === 'stretch-from' && shadedSource !== ov.pathSource) {
    shadedSource = ov.pathSource;
    ov.shading = computeShading({ mode: shadeMode, doc, result, source: ov.pathSource, compareWith, use3D });
  }
  ov.path = [];
  ov.pathPreview = false;
  ov.pathLabel = null;
  ov.unreachable = null;
  const s = ov.pathSource;
  const out = $('pathOut');
  if (s === null || !doc.points[s]) {
    ov.pathSource = null;
    sourceTree = null;
    out.innerHTML = '';
    return;
  }
  if (!sourceTree || sourceTree.source !== s) sourceTree = dijkstra(result.graph, s);
  const t = pathTarget ?? (tool === 'path' ? pathHover : null);
  if (t === null || t === s || !doc.points[t]) {
    out.innerHTML = tool === 'path' ? `<dt>From</dt><dd>point ${s}</dd><dt>To</dt><dd>hover / click a point…</dd>` : '';
    return;
  }
  const r = pathFromTree(result.graph, sourceTree, t, result.reference);
  const reachable = r.graphDistance < Infinity;
  const viaVis = result.reference.kind === 'visibility' && Math.abs(r.referenceDistance - r.straightDistance) > 1e-9;
  ov.path = r.path;
  ov.pathPreview = pathTarget === null;
  ov.unreachable = reachable ? null : t;
  ov.pathLabel = {
    at: t,
    bad: !reachable,
    lines: reachable
      ? [`${s} → ${t}: ${r.path.length - 1} edge${r.path.length === 2 ? '' : 's'}`, `along edges ${r.graphDistance.toFixed(1)}`, `straight ${r.straightDistance.toFixed(1)}`,
        ...(viaVis ? [`visibility path ${r.referenceDistance.toFixed(1)}`] : []), `spanning ratio ${r.dilation.toFixed(3)}`]
      : [`${s} → ${t}: not connected`, result.edges.length ? 'no path along edges' : 'no edges – choose a triangulation'],
  };
  out.innerHTML =
    `<dt>Path</dt><dd>${s} → ${t}${ov.pathPreview ? ' (preview)' : ''}</dd>` +
    `<dt>Straight line</dt><dd>${r.straightDistance.toFixed(2)}</dd>` +
    `<dt>Using edges</dt><dd class="${reachable ? '' : 'bad'}">${reachable ? r.graphDistance.toFixed(2) : 'not connected'}</dd>` +
    (viaVis ? `<dt>Visibility path</dt><dd>${r.referenceDistance.toFixed(2)}</dd>` : '') +
    `<dt>Spanning ratio</dt><dd class="${reachable ? '' : 'bad'}">${reachable ? r.dilation.toFixed(4) : '∞'}</dd>`;
}

function refreshUi(): void {
  document.querySelectorAll<HTMLButtonElement>('#tools button').forEach((b) => b.classList.toggle('active', b.dataset['tool'] === tool));
  $('toolHint').textContent = TOOL_HINTS[tool];
  $<HTMLSelectElement>('method').value = doc.method;
  const hint = $('methodHint');
  const ignoresConstraints = doc.constraints.length > 0 && !CONSTRAINT_AWARE.has(doc.method) && doc.method !== 'none';
  hint.textContent = ignoresConstraints
    ? `⚠ This method ignores the ${doc.constraints.length} green constraint${doc.constraints.length === 1 ? ', so edges may cross it' : 's, so edges may cross them'}. Choose Constrained Delaunay or Constrained Greedy.`
    : METHODS.find((m) => m.id === doc.method)!.hint;
  hint.classList.toggle('warn', ignoresConstraints);
  $('insideOnlyRow').hidden = doc.method !== 'cdt';
  $<HTMLInputElement>('insideOnly').checked = doc.insideOnly;
  $<HTMLButtonElement>('undo').disabled = !history.canUndo;
  $<HTMLButtonElement>('redo').disabled = !history.canRedo;

  $<HTMLSelectElement>('shadeMode').value = shadeMode;
  $<HTMLSelectElement>('compareWith').value = compareWith;
  $('compareRow').hidden = shadeMode !== 'difference';
  $<HTMLInputElement>('showContours').checked = showContours;
  $<HTMLInputElement>('showContours').disabled = !doc.heights;
  $<HTMLInputElement>('use3D').checked = use3D;
  $<HTMLInputElement>('use3D').disabled = !doc.heights;
  $<HTMLButtonElement>('terrainRemove').disabled = !doc.heights;
  $('view3d').textContent = view3D ? 'Back to 2D' : '3D view';
  $('spin3d').textContent = spinning ? 'Stop spin' : 'Spin';
  $<HTMLButtonElement>('spin3d').disabled = !view3D;
  $('terrainHint').textContent = view3D
    ? 'Drag to orbit, scroll to zoom, Play to build the surface step by step. Editing tools work in the 2D view.'
    : doc.heights
      ? `${doc.terrain ? TERRAINS.find((t) => t.id === doc.terrain!.kind)!.label : 'Imported heights'}: ${doc.heights.length ? `${Math.min(...doc.heights).toFixed(0)}–${Math.max(...doc.heights).toFixed(0)}` : 'no points'}.`
      : 'No heights: pick a terrain and press “Add heights”, or generate “Terrain”.';

  const err = $('error');
  const message = result.error ?? result.warning;
  err.hidden = !message;
  err.textContent = message ?? '';
  err.classList.toggle('warning', !result.error && !!result.warning);

  const fmt = (v: number, d = 1) => (Number.isFinite(v) ? v.toFixed(d) : '—');
  $('stats').innerHTML =
    `<dt>Points</dt><dd>${doc.points.length}${result.duplicates.length ? ` (${result.duplicates.length} duplicate)` : ''}</dd>` +
    `<dt>Constraints</dt><dd>${doc.constraints.length}</dd>` +
    `<dt>Edges</dt><dd>${result.edges.length}</dd>` +
    `<dt>Triangles</dt><dd>${result.triangles.length}</dd>` +
    `<dt>Smallest angle</dt><dd>${result.minAngle === null ? '—' : fmt(result.minAngle, 2) + '°'}</dd>` +
    `<dt>Total edge length</dt><dd>${fmt(result.totalLength, 0)}</dd>` +
    result.notes.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('') +
    `<dt>Time</dt><dd>${fmt(result.ms, 2)} ms</dd>` +
    `<dt title="Point pairs so close to a tie that ordinary arithmetic could not decide them, so they were checked exactly">Near-ties checked exactly</dt><dd>${result.exactFallbacks}</dd>`;

  const dOut = $('dilationOut');
  if (dil) {
    dOut.innerHTML =
      `<dt>Spanning ratio</dt><dd class="${dil.max === Infinity ? 'bad' : ''}">${dil.max === Infinity ? '∞ (disconnected)' : dil.max.toFixed(4)}</dd>` +
      `<dt>Mean over pairs</dt><dd>${dil.mean.toFixed(4)}</dd>` +
      (dil.worstPair ? `<dt>Worst pair</dt><dd>${dil.worstPair[0]} – ${dil.worstPair[1]}</dd>` : '');
  } else {
    dOut.innerHTML = result.edges.length ? `<dt>Spanning ratio</dt><dd>press “Compute spanning ratio”</dd>` : '';
  }
  ov.worstPair = showWorst && dil?.worstPair ? dil.worstPair : null;
  ov.worstPath = [];
  ov.worstLabel = null;
  if (ov.worstPair) {
    const [a, b] = ov.worstPair;
    const r = pathFromTree(result.graph, dijkstra(result.graph, a), b, result.reference);
    const viaVis = result.reference.kind === 'visibility' && Math.abs(r.referenceDistance - r.straightDistance) > 1e-9;
    ov.worstPath = r.path;
    ov.worstLabel = r.graphDistance < Infinity
      ? [`worst pair ${a} – ${b}`, `along edges ${r.graphDistance.toFixed(1)}`, `straight ${r.straightDistance.toFixed(1)}`,
        ...(viaVis ? [`visibility path ${r.referenceDistance.toFixed(1)}`] : []), `spanning ratio ${r.dilation.toFixed(3)}`]
      : [`worst pair ${a} – ${b}`, 'not connected (ratio ∞)'];
  }
  $('worstBtn').textContent = showWorst ? 'Hide worst pair' : 'Show worst pair';
  $<HTMLSelectElement>('measure').value = measure;
  $('measureHint').textContent = doc.constraints.length
    ? measure === 'visibility'
      ? 'Each path is compared with the shortest route that goes around the constraints, as in the thesis.'
      : 'Each path is compared with a straight line, even one through a constraint (also called “dilation”).'
    : 'With no constraints, both give the same answer.';

  const msg = animationSupport(doc);
  const animMsg = $('animMsg');
  animMsg.textContent = anim.frames.length
    ? `Step ${anim.index + 1} of ${anim.frames.length}` + (anim.stride > 1 ? ` · every ${ordinal(anim.stride)} of ${anim.steps.toLocaleString()} steps` : '')
    : (anim.error ?? msg ?? 'Press Play to watch the algorithm step by step.');
  animMsg.classList.toggle('warn', !anim.frames.length && anim.error !== null);
  for (const id of ['animPlay', 'animStep', 'animBack']) $<HTMLButtonElement>(id).disabled = msg !== null && !anim.frames.length;
  $<HTMLButtonElement>('animStop').disabled = !anim.frames.length;
  $('animPlay').textContent = anim.playing ? '❚❚ Pause' : '▶︎ Play';
  const slider = $<HTMLInputElement>('animSlider');
  slider.max = String(Math.max(0, anim.frames.length - 1));
  slider.value = String(anim.index);
  slider.disabled = !anim.frames.length;

  $('status').textContent = ov.frame ? ov.frame.caption : '';
}

let drawQueued = false;
function redraw(): void {
  if (drawQueued) return;
  drawQueued = true;
  requestAnimationFrame(() => {
    drawQueued = false;
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (view3D) {
      draw3D(ctx, cam3d, doc, scene3D());
      if (ov.shading?.legend && !ov.frame) drawLegend(ctx, cam3d, ov.shading.legend);
    } else {
      draw(ctx, cam, doc, result, ov);
    }
  });
}

// ---------------------------------------------------------------------------
// 3D scene, transitions and spin
// ---------------------------------------------------------------------------

const FRAME_COLORS = { removed: '#e05555', added: '#3fae6a', ear: '#3d8fd6' } as const;
const frameTriangles = new WeakMap<Frame, Triangle[]>();
const triKey = (t: readonly number[]) => [...t].sort((a, b) => a - b).join(',');

/** What the 3D view shows: the live result (with shading) or the current animation frame, built up on the surface. */
function scene3D(): Scene3D {
  const f = ov.frame;
  if (f) {
    let tris = frameTriangles.get(f);
    if (!tris) {
      tris = facesOfPlanarGraph(doc.points, f.edges.slice(0, f.edgeCount ?? f.edges.length), 3);
      frameTriangles.set(f, tris);
    }
    const role = new Map((f.fills ?? []).map((x) => [triKey(x.tri), FRAME_COLORS[x.role]]));
    const lines: Scene3D['lines'][number][] = [{ edges: doc.constraints, color: '#1f8a4c', width: 3 }];
    if (f.removedEdges?.length) lines.push({ edges: f.removedEdges, color: '#d64541', width: 2.5, dashed: true });
    if (f.candidate) {
      lines.push({ edges: [f.candidate.edge], color: f.candidate.accepted ? '#27ae60' : '#d64541', width: 4, dashed: !f.candidate.accepted });
    }
    const faded = f.inserted ? new Set(doc.points.map((_, i) => i).filter((i) => !f.inserted!.has(i))) : null;
    // With heights, the surface being built wears the elevation colours; the step's highlights go on top.
    const h = doc.heights;
    const lo = h ? Math.min(...h) : 0, hi = h ? Math.max(...h) : 1;
    const base = (t: Triangle) => (h && hi > lo ? rampColor(ORANGE, ((h[t[0]]! + h[t[1]]! + h[t[2]]!) / 3 - lo) / (hi - lo)) : null);
    return { triangles: tris, fills: tris.map((t) => role.get(triKey(t)) ?? base(t)), lines, focus: f.focus ?? null, faded };
  }
  const lines: Scene3D['lines'][number][] = [];
  if (ov.shading?.extraEdges) lines.push({ edges: ov.shading.extraEdges.edges, color: ov.shading.extraEdges.color, width: 2, dashed: true });
  if (ov.shading?.ownEdges) lines.push({ edges: ov.shading.ownEdges.edges, color: ov.shading.ownEdges.color, width: 2.5 });
  lines.push({ edges: doc.constraints, color: '#1f8a4c', width: 3 });
  const asEdges = (path: readonly number[]) => path.slice(1).map((v, k): [number, number] => [path[k]!, v]);
  if (ov.worstPair && ov.worstPath.length > 1) lines.push({ edges: asEdges(ov.worstPath), color: '#8e44ad', width: 4 });
  if (ov.path.length > 1) lines.push({ edges: asEdges(ov.path), color: '#c2255c', width: 4 });
  return { triangles: result.triangles, fills: ov.shading?.triangleFill ?? null, lines };
}

let transition = 0;
let saved3D = { yaw: -35, pitch: DEFAULT_PITCH };

/** Animate into 3D (the map tilts and the terrain rises) or back down to the flat 2D map. */
function setView3D(on: boolean): void {
  cancelAnimationFrame(transition);
  const from = { rise: cam3d.rise, pitch: cam3d.pitch, yaw: cam3d.yaw };
  if (on) {
    if (!view3D) Object.assign(cam3d, { rise: 0, pitch: 0, yaw: 0 }), Object.assign(from, { rise: 0, pitch: 0, yaw: 0 });
    view3D = true;
    endChain();
  } else {
    saved3D = { yaw: cam3d.yaw, pitch: cam3d.pitch };
  }
  const to = on ? { rise: 1, ...saved3D } : { rise: 0, pitch: 0, yaw: 0 };
  const start = performance.now(), duration = 900;
  const step = (now: number) => {
    const k = ease(Math.min(1, (now - start) / duration));
    cam3d.rise = from.rise + (to.rise - from.rise) * k;
    cam3d.pitch = from.pitch + (to.pitch - from.pitch) * k;
    cam3d.yaw = from.yaw + (to.yaw - from.yaw) * k;
    redraw();
    if (k < 1) transition = requestAnimationFrame(step);
    else if (!on) {
      view3D = false;
      spinning = false;
      refreshUi();
      redraw();
    }
  };
  transition = requestAnimationFrame(step);
  refreshAll();
}

let spinning = false;
let spinLast = 0;
function spinLoop(now: number): void {
  if (!spinning || !view3D) return;
  if (drag?.kind !== 'orbit') cam3d.yaw = (cam3d.yaw - ((now - spinLast) / 1000) * 20) % 360;
  spinLast = now;
  redraw();
  requestAnimationFrame(spinLoop);
}
function toggleSpin(): void {
  spinning = !spinning && view3D;
  if (spinning) {
    spinLast = performance.now();
    requestAnimationFrame(spinLoop);
  }
  refreshUi();
}

// ---------------------------------------------------------------------------
// Animation
// ---------------------------------------------------------------------------

function ordinal(n: number): string {
  const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th';
  return `${n}${s}`;
}

function startAnimation(): boolean {
  if (anim.frames.length) return true;
  anim.error = null;
  if (result.error) {
    anim.error = `Can't animate: ${result.error}`;
    return false;
  }
  try {
    const recording = recordAnimation(doc);
    anim.frames = recording.frames;
    anim.steps = recording.steps;
    anim.stride = recording.stride;
  } catch (e) {
    anim.error = `Can't animate: ${friendlyError(e)}`;
    return false;
  }
  anim.index = 0;
  if (!anim.frames.length) anim.error = 'Nothing to animate for this input.';
  return anim.frames.length > 0;
}

function showFrame(i: number): void {
  anim.index = Math.max(0, Math.min(anim.frames.length - 1, i));
  ov.frame = anim.frames[anim.index] ?? null;
  refreshUi();
  redraw();
}

function tick(): void {
  if (!anim.playing) return;
  if (anim.index >= anim.frames.length - 1) {
    anim.playing = false;
    refreshUi();
    return;
  }
  showFrame(anim.index + 1);
  anim.timer = window.setTimeout(tick, 1000 / Number($<HTMLInputElement>('animSpeed').value));
}

/**
 * Run `then` once the animation is recorded. Recording a large input can take a moment,
 * so the first time a "Preparing" message is shown and painted before the work starts.
 */
let preparing = false;
function withRecording(then: () => void): void {
  if (anim.frames.length) return then();
  if (preparing) return;
  preparing = true;
  $('animMsg').textContent = 'Preparing the animation…';
  $('animMsg').classList.remove('warn');
  setTimeout(() => {
    preparing = false;
    if (startAnimation()) then();
    else refreshUi();
  }, 30);
}

function togglePlay(): void {
  if (anim.playing) {
    anim.playing = false;
    clearTimeout(anim.timer);
    refreshUi();
    return;
  }
  withRecording(() => {
    if (anim.index >= anim.frames.length - 1) anim.index = 0;
    anim.playing = true;
    showFrame(anim.index);
    anim.timer = window.setTimeout(tick, 1000 / Number($<HTMLInputElement>('animSpeed').value));
  });
}
function step(delta: number): void {
  withRecording(() => {
    anim.playing = false;
    clearTimeout(anim.timer);
    showFrame(ov.frame ? anim.index + delta : delta > 0 ? 0 : anim.frames.length - 1);
  });
}

function stopAnimation(): void {
  anim.error = null;
  anim.playing = false;
  clearTimeout(anim.timer);
  anim.frames = [];
  anim.index = 0;
  ov.frame = null;
}

// ---------------------------------------------------------------------------
// Pointer interaction
// ---------------------------------------------------------------------------

function pointAt(sx: number, sy: number, radius = 9): number | null {
  let best: number | null = null, bestD = radius * radius;
  doc.points.forEach((p, i) => {
    const s = cam.toScreen(p);
    const d = (s.x - sx) ** 2 + (s.y - sy) ** 2;
    if (d <= bestD) {
      bestD = d;
      best = i;
    }
  });
  return best;
}

function constraintAt(sx: number, sy: number, tol = 6): number | null {
  let best: number | null = null, bestD = tol;
  doc.constraints.forEach(([a, b], k) => {
    const p = cam.toScreen(doc.points[a]!), q = cam.toScreen(doc.points[b]!);
    const dx = q.x - p.x, dy = q.y - p.y, len2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((sx - p.x) * dx + (sy - p.y) * dy) / len2));
    const d = Math.hypot(p.x + t * dx - sx, p.y + t * dy - sy);
    if (d < bestD) {
      bestD = d;
      best = k;
    }
  });
  return best;
}

/** World coordinates of a click, rounded to whole units like v1 (when zoomed out enough). */
function worldAt(sx: number, sy: number): Point {
  const w = cam.toWorld(sx, sy);
  return cam.scale <= 4 ? { x: Math.round(w.x), y: Math.round(w.y) } : w;
}

let drag: { kind: 'pan' | 'orbit'; x: number; y: number } | { kind: 'point'; index: number; moved: boolean } | null = null;
let spaceDown = false;

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('pointerdown', (e) => {
  const { offsetX: sx, offsetY: sy } = e;
  canvas.setPointerCapture(e.pointerId);
  if (view3D) {
    drag = { kind: 'orbit', x: sx, y: sy };
    return;
  }
  if (e.button === 1 || spaceDown || (e.button === 0 && e.altKey)) {
    drag = { kind: 'pan', x: sx, y: sy };
    return;
  }
  // Any editing or path click leaves the animation and returns to the live result.
  if (anim.frames.length) {
    stopAnimation();
    refreshUi();
    redraw();
  }
  const hit = pointAt(sx, sy);
  const right = e.button === 2;

  if (tool === 'point') {
    if (hit !== null && (right || e.shiftKey)) {
      if (ov.pathSource === hit || pathTarget === hit) ov.pathSource = pathTarget = null;
      else {
        if (ov.pathSource !== null && ov.pathSource > hit) ov.pathSource--;
        if (pathTarget !== null && pathTarget > hit) pathTarget--;
      }
      commit(deletePoint(doc, hit));
    } else if (hit !== null && !right) {
      drag = { kind: 'point', index: hit, moved: false };
    } else if (!right) {
      commit(addPoint(doc, worldAt(sx, sy)));
    }
    return;
  }

  if (tool === 'constraint') {
    if (right) {
      if (ov.chainFrom !== null) endChain();
      else {
        const k = constraintAt(sx, sy);
        if (k !== null) commit(deleteConstraint(doc, k));
      }
      return;
    }
    let target = hit;
    let next = doc;
    if (target === null) {
      next = addPoint(doc, worldAt(sx, sy));
      target = next.points.length - 1;
    }
    if (ov.chainFrom === null) {
      chainStart = target;
      ov.chainFrom = target;
      if (next !== doc) commit(next);
      else redraw();
      return;
    }
    const from = ov.chainFrom;
    const blocker = next.constraints.find(([c, d]) => edgesConflict(next.points, from, target, c, d) && !(Math.min(from, target) === c && Math.max(from, target) === d));
    if (blocker) {
      flash(`That edge would cross the constraint ${blocker[0]}–${blocker[1]}; constraints may not cross.`, true);
      return;
    }
    next = addConstraint(next, from, target);
    const switched = !CONSTRAINT_AWARE.has(next.method);
    if (switched) next = { ...next, method: 'cdt' };
    if (target === chainStart) endChain();
    else ov.chainFrom = target;
    commit(next);
    if (switched) flash('Switched to Constrained Delaunay so the triangulation respects your constraints.');
    return;
  }

  const snapped = tool === 'path' ? pointAt(sx, sy, PATH_SNAP) : null;
  if (tool === 'path' && snapped !== null) {
    const hit = snapped;
    if (ov.pathSource === null || pathTarget !== null) {
      ov.pathSource = hit;
      pathTarget = null;
    } else if (hit !== ov.pathSource) {
      pathTarget = hit;
    }
    refreshPath();
    redraw();
  }
});

canvas.addEventListener('pointermove', (e) => {
  const { offsetX: sx, offsetY: sy } = e;
  if (view3D) {
    if (drag?.kind === 'orbit') {
      cam3d.orbit(sx - drag.x, sy - drag.y);
      drag.x = sx;
      drag.y = sy;
      redraw();
    }
    return;
  }
  ov.cursor = cam.toWorld(sx, sy);
  if (drag?.kind === 'pan') {
    cam.panBy(sx - drag.x, sy - drag.y);
    drag.x = sx;
    drag.y = sy;
  } else if (drag?.kind === 'point') {
    commit(movePoint(doc, drag.index, worldAt(sx, sy)), { coalesce: drag.moved });
    drag.moved = true;
  }
  ov.hoverPoint = drag ? null : pointAt(sx, sy, tool === 'path' ? PATH_SNAP : 9);
  const t = tool === 'path' ? -1 : triangleAt(doc.points, result.triangles, ov.cursor);
  ov.hoverTriangle = t >= 0 ? (result.triangles[t] as Triangle) : null;
  if (tool === 'path' && ov.pathSource !== null && pathTarget === null && ov.hoverPoint !== pathHover) {
    pathHover = ov.hoverPoint;
    refreshPath();
  }
  redraw();
});

canvas.addEventListener('pointerup', () => {
  drag = null;
});

canvas.addEventListener('pointerleave', () => {
  if (pathHover !== null) {
    pathHover = null;
    refreshPath();
  }
  ov.hoverPoint = null;
  ov.hoverTriangle = null;
  ov.cursor = null;
  redraw();
});

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  if (view3D) {
    cam3d.zoom = Math.min(8, Math.max(0.2, cam3d.zoom * Math.exp(-e.deltaY * 0.0015)));
    redraw();
    return;
  }
  cam.zoomAt(e.offsetX, e.offsetY, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)));
  redraw();
}, { passive: false });

function endChain(): void {
  ov.chainFrom = null;
  chainStart = null;
  redraw();
}

function setTool(t: Tool): void {
  tool = t;
  endChain();
  if (anim.frames.length) stopAnimation();
  if (t !== 'path') {
    ov.pathSource = null;
    pathTarget = null;
  }
  refreshPath();
  refreshUi();
  redraw();
}

// ---------------------------------------------------------------------------
// Keyboard
// ---------------------------------------------------------------------------

// About
const aboutDialog = $<HTMLDialogElement>('about');
$('aboutBtn').addEventListener('click', () => aboutDialog.showModal());
aboutDialog.addEventListener('click', (e) => {
  if (e.target !== aboutDialog) return;
  // Clicks on the dialog's own padding also target it: close only when outside its box.
  const r = aboutDialog.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) aboutDialog.close();
});
if (!localStorage.getItem('triangulation-v3-about-seen')) {
  localStorage.setItem('triangulation-v3-about-seen', '1');
  aboutDialog.showModal();
}

window.addEventListener('keydown', (e) => {
  if (aboutDialog.open) return; // the dialog handles its own keys (Esc closes it)
  if ((e.target as HTMLElement).matches('input[type=number], select')) return;
  if (e.key === '?') {
    aboutDialog.showModal();
    return;
  }
  const mod = e.metaKey || e.ctrlKey;
  if (mod && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    if (e.shiftKey ? history.redo() : history.undo()) {
      doc = history.current;
      stopAnimation();
      endChain();
      recompute();
      autosave();
    }
    return;
  }
  if (mod) return;
  switch (e.key) {
    case ' ': spaceDown = true; e.preventDefault(); break;
    case 'Escape':
      if (ov.chainFrom !== null) endChain();
      else { stopAnimation(); refreshUi(); redraw(); }
      break;
    case '1': setTool('point'); break;
    case '2': setTool('constraint'); break;
    case '3': setTool('path'); break;
    case 'f': case 'F': cam.fit(doc.points); redraw(); break;
    case 'p': case 'P': togglePlay(); break;
    case 'ArrowRight': step(1); break;
    case 'ArrowLeft': step(-1); break;
    case 'Delete': case 'Backspace':
      if (ov.hoverPoint !== null) { commit(deletePoint(doc, ov.hoverPoint)); ov.hoverPoint = null; }
      break;
  }
});
window.addEventListener('keyup', (e) => {
  if (e.key === ' ') spaceDown = false;
});

// ---------------------------------------------------------------------------
// Controls
// ---------------------------------------------------------------------------

const methodSelect = $<HTMLSelectElement>('method');
for (const m of METHODS) methodSelect.add(new Option(m.label, m.id));
methodSelect.addEventListener('change', () => commit({ ...doc, method: methodSelect.value as Method }));
$<HTMLInputElement>('insideOnly').addEventListener('change', (e) => commit({ ...doc, insideOnly: (e.target as HTMLInputElement).checked }));

document.querySelectorAll<HTMLButtonElement>('#tools button').forEach((b) =>
  b.addEventListener('click', () => setTool(b.dataset['tool'] as Tool)),
);

$('animPlay').addEventListener('click', togglePlay);
$('animStep').addEventListener('click', () => step(1));
$('animBack').addEventListener('click', () => step(-1));
$('animStop').addEventListener('click', () => { stopAnimation(); refreshUi(); redraw(); });
$<HTMLInputElement>('animSlider').addEventListener('input', (e) => {
  anim.playing = false;
  clearTimeout(anim.timer);
  showFrame(Number((e.target as HTMLInputElement).value));
});

$('dilationBtn').addEventListener('click', () => {
  if (!result.edges.length) return;
  $('dilationOut').innerHTML = '<dt>Spanning ratio</dt><dd>computing…</dd>';
  setTimeout(() => { dil = dilation(result); refreshUi(); redraw(); }, 10);
});
$('worstBtn').addEventListener('click', () => {
  showWorst = !showWorst;
  if (showWorst && !dil && result.edges.length) dil = dilation(result);
  refreshUi();
  redraw();
});

$('genBtn').addEventListener('click', () => {
  const kind = $<HTMLSelectElement>('genKind').value as Generator;
  const n = Math.max(3, Math.min(100000, Math.round(Number($<HTMLInputElement>('genCount').value) || 60)));
  const g = generate(kind, n);
  let method = doc.method;
  if (kind === 'polygon' && !['cdt', 'ear-clipping', 'greedy-constrained'].includes(method)) method = 'cdt';
  ov.pathSource = pathTarget = null;
  showWorst = false;
  let next: DocState = { ...doc, ...g, method, insideOnly: kind === 'polygon', heights: null, terrain: null };
  if (kind === 'terrain') {
    const terrainKind = $<HTMLSelectElement>('terrainKind').value as TerrainKind;
    next = applyTerrain(next, terrainKind, Math.floor(Math.random() * 1e9));
    shadeMode = 'elevation';
    showContours = true;
  } else if (doc.terrain) {
    next = applyTerrain(next, doc.terrain.kind, doc.terrain.seed); // keep the same ground under new points
  }
  commit(next);
  cam.fit(doc.points);
  redraw();
});

$('undo').addEventListener('click', () => { if (history.undo()) { doc = history.current; stopAnimation(); recompute(); autosave(); } });
$('redo').addEventListener('click', () => { if (history.redo()) { doc = history.current; stopAnimation(); recompute(); autosave(); } });
$('clear').addEventListener('click', () => {
  ov.pathSource = pathTarget = null;
  endChain();
  commit({ ...doc, points: [], constraints: [], insideOnly: false, heights: doc.terrain ? [] : null });
});

// --- Shading & terrain controls ---
const shadeSelect = $<HTMLSelectElement>('shadeMode');
for (const m of SHADE_MODES) shadeSelect.add(new Option(m.label, m.id));
const compareSelect = $<HTMLSelectElement>('compareWith');
for (const m of METHODS) if (m.id !== 'none') compareSelect.add(new Option(m.label, m.id));
const terrainSelect = $<HTMLSelectElement>('terrainKind');
for (const t of TERRAINS) terrainSelect.add(new Option(t.label, t.id));
const refreshAll = () => { refreshShading(); refreshUi(); redraw(); };
shadeSelect.addEventListener('change', () => { shadeMode = shadeSelect.value as ShadeMode; refreshAll(); });
compareSelect.addEventListener('change', () => { compareWith = compareSelect.value as Method; refreshAll(); });
$<HTMLInputElement>('showContours').addEventListener('change', (e) => { showContours = (e.target as HTMLInputElement).checked; refreshAll(); });
$<HTMLSelectElement>('measure').addEventListener('change', (e) => {
  measure = (e.target as HTMLSelectElement).value as 'visibility' | 'straight';
  recompute();
});
$<HTMLInputElement>('use3D').addEventListener('change', (e) => { use3D = (e.target as HTMLInputElement).checked; recompute(); });
$('terrainApply').addEventListener('click', () => {
  if (!doc.points.length) return flash('Add some points first (or generate “Terrain”).', true);
  commit(applyTerrain(doc, terrainSelect.value as TerrainKind, Math.floor(Math.random() * 1e9)));
  if (shadeMode === 'none') shadeMode = 'elevation';
  showContours = true;
  refreshAll();
});
$('terrainRemove').addEventListener('click', () => {
  if (shadeMode === 'elevation') shadeMode = 'none';
  showContours = false;
  if (view3D) setView3D(false);
  commit(removeTerrain(doc));
});
$('view3d').addEventListener('click', () => setView3D(!view3D));
$('spin3d').addEventListener('click', toggleSpin);
$<HTMLInputElement>('exaggeration').addEventListener('input', (e) => { cam3d.exaggeration = Number((e.target as HTMLInputElement).value); redraw(); });
$('fit').addEventListener('click', () => { cam.fit(doc.points); redraw(); });
$<HTMLInputElement>('showCircles').addEventListener('change', (e) => { ov.showCircumcircle = (e.target as HTMLInputElement).checked; redraw(); });
$<HTMLInputElement>('showVoronoi').addEventListener('change', (e) => {
  showVoronoi = (e.target as HTMLInputElement).checked;
  refreshVoronoi();
  redraw();
});
$<HTMLInputElement>('showLabels').addEventListener('change', (e) => { ov.showLabels = (e.target as HTMLInputElement).checked; redraw(); });

$('openBtn').addEventListener('click', () => $<HTMLInputElement>('openFile').click());
$<HTMLInputElement>('openFile').addEventListener('change', async (e) => {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  try {
    const { doc: opened, note } = parseDocument(new Uint8Array(await file.arrayBuffer()));
    ov.pathSource = pathTarget = null;
    commit(opened);
    cam.fit(doc.points);
    flash(note);
  } catch (err) {
    flash(`Could not open ${file.name}: ${err instanceof Error ? err.message : String(err)}`, true);
  }
});
$('saveJson').addEventListener('click', () => download('triangulation.json', toJson(doc), 'application/json'));
$('exportSvg').addEventListener('click', () => download('triangulation.svg', toSvg(doc, result, ov.path), 'image/svg+xml'));
$('exportPng').addEventListener('click', () => canvas.toBlob((b) => b && download('triangulation.png', b, 'image/png')));

function flash(text: string, isError = false): void {
  const el = isError ? $('error') : $('status');
  el.hidden = false;
  el.textContent = text;
  setTimeout(() => refreshUi(), 4000);
}

// ---------------------------------------------------------------------------
// Persistence and layout
// ---------------------------------------------------------------------------

function autosave(): void {
  try {
    localStorage.setItem(STORAGE_KEY, toJson(doc));
  } catch {
    /* storage full or unavailable: ignore */
  }
}

function loadAutosave(): DocState | null {
  try {
    const s = localStorage.getItem(STORAGE_KEY);
    return s ? parseDocument(new TextEncoder().encode(s)).doc : null;
  } catch {
    return null;
  }
}

let firstLayout = true;
new ResizeObserver(() => {
  const dpr = window.devicePixelRatio || 1;
  const { clientWidth: w, clientHeight: h } = canvas;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  cam.width = w;
  cam.height = h;
  cam3d.width = w;
  cam3d.height = h;
  if (firstLayout) {
    cam.fit(doc.points.length ? doc.points : [{ x: 0, y: 0 }, { x: 1000, y: 800 }]);
    firstLayout = false;
  }
  redraw();
}).observe(canvas);

recompute();
