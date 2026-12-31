import { CitySpec, RoadNode } from "@/data/cities/types";

export interface NavEdge {
  toId: string;
  length: number;
  width: number;
  speedLimit: number;
  isBridge: boolean;
}

export interface CityGraph {
  nodeMap: Map<string, RoadNode>;
  adj: Map<string, NavEdge[]>;
  signalSet: Set<string>;
}

/** Builds undirected adjacency graph from CitySpec road segments. */
export function buildCityGraph(spec: CitySpec): CityGraph {
  const nodeMap = new Map<string, RoadNode>();
  const adj = new Map<string, NavEdge[]>();

  spec.nodes.forEach((n) => {
    nodeMap.set(n.id, n);
    adj.set(n.id, []);
  });

  spec.segments.forEach((seg) => {
    const a = nodeMap.get(seg.from);
    const b = nodeMap.get(seg.to);
    if (!a || !b) return;
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    adj.get(a.id)?.push({
      toId: b.id,
      length: len,
      width: seg.width,
      speedLimit: seg.speedLimit,
      isBridge: Boolean(seg.isBridge),
    });
    adj.get(b.id)?.push({
      toId: a.id,
      length: len,
      width: seg.width,
      speedLimit: seg.speedLimit,
      isBridge: Boolean(seg.isBridge),
    });
  });

  return { nodeMap, adj, signalSet: new Set(spec.signalNodeIds) };
}

export function findNearestNode(graph: CityGraph, x: number, z: number): RoadNode | null {
  let best: RoadNode | null = null;
  let bestD = Infinity;
  graph.nodeMap.forEach((n) => {
    const d = (n.x - x) * (n.x - x) + (n.z - z) * (n.z - z);
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  });
  return best;
}

/** Shortest-path node sequence using simple Dijkstra (tiny 25-node graph -> microseconds!). */
export function findRoute(graph: CityGraph, startId: string, goalId: string): RoadNode[] {
  if (startId === goalId) {
    const n = graph.nodeMap.get(goalId);
    return n ? [n] : [];
  }
  const dist = new Map<string, number>();
  const prev = new Map<string, string>();
  const unvisited = new Set<string>(graph.nodeMap.keys());
  graph.nodeMap.forEach((_, id) => dist.set(id, Infinity));
  dist.set(startId, 0);

  while (unvisited.size > 0) {
    let curr: string | null = null;
    let best = Infinity;
    unvisited.forEach((id) => {
      const d = dist.get(id) ?? Infinity;
      if (d < best) {
        best = d;
        curr = id;
      }
    });
    if (!curr || best === Infinity) break;
    if (curr === goalId) break;
    unvisited.delete(curr);

    const edges = graph.adj.get(curr) ?? [];
    for (const e of edges) {
      if (!unvisited.has(e.toId)) continue;
      const alt = best + e.length;
      if (alt < (dist.get(e.toId) ?? Infinity)) {
        dist.set(e.toId, alt);
        prev.set(e.toId, curr);
      }
    }
  }

  const path: RoadNode[] = [];
  let step: string | undefined = goalId;
  while (step) {
    const n = graph.nodeMap.get(step);
    if (n) path.unshift(n);
    if (step === startId) break;
    step = prev.get(step);
  }
  return path;
}

/** Shared traffic light cycle: 10s EW green -> 10s NS green (staggered per node ID!). */
export function isSignalGreen(nodeId: string, axis: "ew" | "ns", elapsed: number): boolean {
  let hash = 0;
  for (let i = 0; i < nodeId.length; i++) hash += nodeId.charCodeAt(i);
  const phase = (elapsed + (hash % 7) * 1.4) % 20;
  return axis === "ew" ? phase < 10 : phase >= 10;
}
