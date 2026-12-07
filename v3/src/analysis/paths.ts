/**
 * Shortest paths along triangulation edges, and dilation (stretch factor).
 *
 * The dilation of a pair (p, q) is  d_G(p, q) / |pq|,  the ratio of the shortest
 * path through the graph to the straight-line distance. The dilation of the
 * graph is the maximum over all pairs – the quantity v1's "Distances" dialog
 * illustrated for one pair at a time.
 *
 * v1 used Floyd–Warshall with 32768 as "infinity", rebuilt it on every query,
 * reported unreachable pairs as distance 0 and drew them as a straight segment.
 * Here unreachable pairs are Infinity with an empty path.
 */

import { euclidean } from '../geometry/points.ts';
import type { Edge, Point } from '../geometry/types.ts';

export interface Graph {
  readonly points: readonly Point[];
  /** When present, distances (edge weights and straight lines) are measured in 3D over the terrain. */
  readonly heights?: ArrayLike<number>;
  /** adjacency[v] = list of [neighbour, edge length] */
  readonly adjacency: ReadonlyArray<ReadonlyArray<readonly [number, number]>>;
}

/** Distance between two vertices of the graph: 2D, or 3D if the graph has heights. */
export function vertexDistance(graph: Pick<Graph, 'points' | 'heights'>, a: number, b: number): number {
  const p = graph.points[a]!, q = graph.points[b]!;
  if (!graph.heights) return euclidean(p, q);
  return Math.hypot(p.x - q.x, p.y - q.y, graph.heights[a]! - graph.heights[b]!);
}

export function buildGraph(points: readonly Point[], edges: readonly Edge[], heights?: ArrayLike<number>): Graph {
  const adjacency: [number, number][][] = points.map(() => []);
  const g = heights ? { points, heights } : { points };
  for (const [a, b] of edges) {
    const w = vertexDistance(g, a, b);
    adjacency[a]!.push([b, w]);
    adjacency[b]!.push([a, w]);
  }
  return heights ? { points, heights, adjacency } : { points, adjacency };
}

/**
 * What a path along the triangulation is compared with. `straight`: the straight-line
 * distance (classic dilation). `visibility`: the shortest path in the visibility graph
 * (the 1998 thesis's spanning ratio; see visibility.ts). Same without constraints.
 */
export interface Reference {
  readonly kind: 'straight' | 'visibility';
  /** Reference distance from `source` to every vertex. */
  distancesFrom(source: number): ArrayLike<number>;
}

export function straightReference(graph: Pick<Graph, 'points' | 'heights'>): Reference {
  return {
    kind: 'straight',
    distancesFrom(source: number) {
      const out = new Float64Array(graph.points.length);
      for (let t = 0; t < out.length; t++) out[t] = vertexDistance(graph, source, t);
      return out;
    },
  };
}

export interface ShortestPathTree {
  readonly source: number;
  readonly dist: Float64Array;
  readonly prev: Int32Array;
}

/** Dijkstra from one source with a binary heap. O((V + E) log V). */
export function dijkstra(graph: Graph, source: number): ShortestPathTree {
  const n = graph.points.length;
  const dist = new Float64Array(n).fill(Infinity);
  const prev = new Int32Array(n).fill(-1);
  dist[source] = 0;
  const heap = new MinHeap();
  heap.push(source, 0);
  while (heap.size) {
    const [u, d] = heap.pop();
    if (d > dist[u]!) continue; // stale entry
    for (const [v, w] of graph.adjacency[u]!) {
      const nd = d + w;
      if (nd < dist[v]!) {
        dist[v] = nd;
        prev[v] = u;
        heap.push(v, nd);
      }
    }
  }
  return { source, dist, prev };
}

export interface PathResult {
  /** Vertex sequence from source to target; empty if unreachable. */
  readonly path: number[];
  readonly graphDistance: number;
  readonly straightDistance: number;
  /** The distance the path is compared with (straight line, or visibility-graph path). */
  readonly referenceDistance: number;
  /** graphDistance / referenceDistance; Infinity if unreachable. */
  readonly dilation: number;
}

export function shortestPath(graph: Graph, source: number, target: number, reference?: Reference): PathResult {
  return pathFromTree(graph, dijkstra(graph, source), target, reference);
}

export function pathFromTree(graph: Graph, tree: ShortestPathTree, target: number, reference?: Reference): PathResult {
  const graphDistance = tree.dist[target]!;
  const straightDistance = vertexDistance(graph, tree.source, target);
  const referenceDistance = reference ? reference.distancesFrom(tree.source)[target]! : straightDistance;
  const path: number[] = [];
  if (graphDistance < Infinity) for (let v = target; v !== -1; v = tree.prev[v]!) path.push(v);
  path.reverse();
  const dilation = referenceDistance === 0 ? 1 : graphDistance / referenceDistance;
  return { path, graphDistance, straightDistance, referenceDistance, dilation };
}

export interface DilationReport {
  /** Maximum dilation over all pairs of distinct vertices (Infinity if the graph is disconnected). */
  readonly max: number;
  /** Pair achieving the maximum. */
  readonly worstPair: readonly [number, number] | null;
  /** Mean dilation over connected pairs. */
  readonly mean: number;
  readonly pairs: number;
  readonly disconnectedPairs: number;
}

/**
 * Dilation over all pairs of the given vertices (default: every vertex with at
 * least one edge), against straight lines or another reference (e.g. the visibility
 * graph, giving the thesis's spanning ratio). n Dijkstra runs: O(n (V + E) log V).
 */
export function graphDilation(graph: Graph, vertices?: readonly number[], reference: Reference = straightReference(graph)): DilationReport {
  const vs = vertices ?? graph.adjacency.flatMap((adj, v) => (adj.length ? [v] : []));
  let max = 0;
  let worstPair: [number, number] | null = null;
  let sum = 0, pairs = 0, disconnected = 0;
  for (let a = 0; a < vs.length; a++) {
    const tree = dijkstra(graph, vs[a]!);
    const ref = reference.distancesFrom(vs[a]!);
    for (let b = a + 1; b < vs.length; b++) {
      const t = vs[b]!;
      const straight = ref[t]!;
      if (straight === 0 || straight === Infinity) continue;
      const ratio = tree.dist[t]! / straight;
      pairs++;
      if (ratio === Infinity) disconnected++;
      else sum += ratio;
      if (ratio > max) {
        max = ratio;
        worstPair = [vs[a]!, t];
      }
    }
  }
  const connected = pairs - disconnected;
  return { max, worstPair, mean: connected ? sum / connected : 0, pairs, disconnectedPairs: disconnected };
}

/**
 * Worst dilation from each vertex to any other vertex (Infinity if some vertex
 * is unreachable; 0 for vertices with no edges). n Dijkstra runs.
 */
export function vertexDilation(graph: Graph, reference: Reference = straightReference(graph)): Float64Array {
  const n = graph.points.length;
  const out = new Float64Array(n);
  const active = graph.adjacency.flatMap((adj, v) => (adj.length ? [v] : []));
  for (const s of active) {
    const tree = dijkstra(graph, s);
    const ref = reference.distancesFrom(s);
    let worst = 1;
    for (const t of active) {
      if (t === s) continue;
      const straight = ref[t]!;
      if (straight === 0 || straight === Infinity) continue;
      worst = Math.max(worst, tree.dist[t]! / straight);
    }
    out[s] = worst;
  }
  return out;
}

class MinHeap {
  private keys: number[] = [];
  private items: number[] = [];
  get size(): number {
    return this.items.length;
  }
  push(item: number, key: number): void {
    const { keys, items } = this;
    let i = items.length;
    items.push(item);
    keys.push(key);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (keys[p]! <= key) break;
      items[i] = items[p]!;
      keys[i] = keys[p]!;
      i = p;
    }
    items[i] = item;
    keys[i] = key;
  }
  pop(): [number, number] {
    const { keys, items } = this;
    const top: [number, number] = [items[0]!, keys[0]!];
    const item = items.pop()!, key = keys.pop()!;
    const n = items.length;
    if (n) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && keys[c + 1]! < keys[c]!) c++;
        if (keys[c]! >= key) break;
        items[i] = items[c]!;
        keys[i] = keys[c]!;
        i = c;
      }
      items[i] = item;
      keys[i] = key;
    }
    return top;
  }
}
