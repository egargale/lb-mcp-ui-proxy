#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

const inputPath = process.argv[2];
const outputPath = process.argv[3];

if (!inputPath || !outputPath) {
  console.error('Usage: node ua-tour-analyze.js <input.json> <output.json>');
  process.exit(1);
}

let data;
try {
  data = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
} catch (err) {
  console.error('Failed to read input: ' + err.message);
  process.exit(1);
}

const nodes = data.nodes || [];
const edges = data.edges || [];
const layers = data.layers || [];

// Build adjacency structures
const nodeMap = new Map();
nodes.forEach(n => nodeMap.set(n.id, n));

// Fan-in: edges pointing TO a node
const fanIn = new Map();
nodes.forEach(n => fanIn.set(n.id, 0));
edges.forEach(e => {
  if (fanIn.has(e.target)) {
    fanIn.set(e.target, fanIn.get(e.target) + 1);
  }
});

// Fan-out: edges pointing FROM a node
const fanOut = new Map();
nodes.forEach(n => fanOut.set(n.id, 0));
edges.forEach(e => {
  if (fanOut.has(e.source)) {
    fanOut.set(e.source, fanOut.get(e.source) + 1);
  }
});

// A. Fan-In Ranking (top 20)
const fanInRanking = nodes
  .map(n => ({ id: n.id, fanIn: fanIn.get(n.id), name: n.name }))
  .sort((a, b) => b.fanIn - a.fanIn)
  .slice(0, 20);

// B. Fan-Out Ranking (top 20)
const fanOutRanking = nodes
  .map(n => ({ id: n.id, fanOut: fanOut.get(n.id), name: n.name }))
  .sort((a, b) => b.fanOut - a.fanOut)
  .slice(0, 20);

// C. Entry Point Candidates
const entryPointNames = ['index.ts', 'index.js', 'main.ts', 'main.js', 'app.ts', 'app.js', 'server.ts', 'server.js', 'mod.rs', 'main.go', 'main.py', '__main__.py', 'manage.py', 'app.py'];
const highFanOutThreshold = nodes.length > 0 ? Math.ceil(nodes.length * 0.10) : 5;
const lowFanInThreshold = nodes.length > 0 ? Math.floor(nodes.length * 0.25) : 5;

const highFanOutIds = new Set(fanOutRanking.slice(0, highFanOutThreshold).map(r => r.id));
const lowFanInIds = new Set(
  nodes
    .map(n => ({ id: n.id, fi: fanIn.get(n.id) }))
    .sort((a, b) => a.fi - b.fi)
    .slice(0, lowFanInThreshold)
    .map(x => x.id)
);

const entryPointCandidates = nodes.map(n => {
  let score = 0;
  if (n.type === 'file') {
    if (entryPointNames.includes(n.name)) score += 3;
    // Root or one level deep
    if (n.filePath) {
      const depth = n.filePath.split('/').length - 1;
      if (depth <= 2) score += 1;
    }
    if (highFanOutIds.has(n.id)) score += 1;
    if (lowFanInIds.has(n.id)) score += 1;
  } else if (n.type === 'document') {
    if (n.name === 'README.md' && (!n.filePath || n.filePath === 'README.md')) score += 5;
    else if (n.filePath && n.filePath.split('/').length <= 2) score += 2;
  }
  return { id: n.id, score, name: n.name, summary: (n.summary || '').substring(0, 200), type: n.type };
}).filter(x => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 5);

// D. BFS Traversal from top CODE entry point
const bfsTraversal = { startNode: null, order: [], depthMap: {}, byDepth: {} };
const topCodeEntry = entryPointCandidates.find(c => c.type === 'file');
if (topCodeEntry) {
  bfsTraversal.startNode = topCodeEntry.id;
  // Build forward adjacency (imports + calls only)
  const forwardAdj = new Map();
  nodes.forEach(n => forwardAdj.set(n.id, []));
  edges.forEach(e => {
    if (e.type === 'imports' || e.type === 'calls') {
      if (forwardAdj.has(e.source) && forwardAdj.has(e.target)) {
        forwardAdj.get(e.source).push(e.target);
      }
    }
  });
  const visited = new Set();
  const queue = [{ id: topCodeEntry.id, depth: 0 }];
  visited.add(topCodeEntry.id);
  while (queue.length > 0) {
    const { id, depth } = queue.shift();
    bfsTraversal.order.push(id);
    bfsTraversal.depthMap[id] = depth;
    if (!bfsTraversal.byDepth[depth]) bfsTraversal.byDepth[depth] = [];
    bfsTraversal.byDepth[depth].push(id);
    const neighbors = forwardAdj.get(id) || [];
    for (const neighbor of neighbors) {
      if (!visited.has(neighbor)) {
        visited.add(neighbor);
        queue.push({ id: neighbor, depth: depth + 1 });
      }
    }
  }
}

// E. Non-Code File Inventory
const nonCodeFiles = {
  documentation: nodes.filter(n => n.type === 'document').map(n => ({ id: n.id, name: n.name, summary: (n.summary || '').substring(0, 200) })),
  infrastructure: nodes.filter(n => ['service', 'pipeline', 'resource'].includes(n.type)).map(n => ({ id: n.id, name: n.name, summary: (n.summary || '').substring(0, 200) })),
  data: nodes.filter(n => ['table', 'schema', 'endpoint'].includes(n.type)).map(n => ({ id: n.id, name: n.name, summary: (n.summary || '').substring(0, 200) })),
  config: nodes.filter(n => n.type === 'config').map(n => ({ id: n.id, name: n.name, summary: (n.summary || '').substring(0, 200) }))
};

// F. Tightly Coupled Clusters
// Build bidirectional edge map
const edgeSet = new Set();
edges.forEach(e => edgeSet.add(e.source + '->' + e.target));

const bidirPairs = [];
nodes.forEach(a => {
  nodes.forEach(b => {
    if (a.id >= b.id) return;
    const ab = a.id + '->' + b.id;
    const ba = b.id + '->' + a.id;
    if (edgeSet.has(ab) && edgeSet.has(ba)) {
      bidirPairs.push([a.id, b.id]);
    }
  });
});

// Count edges between pairs
function edgesBetween(nodeIds) {
  const set = new Set(nodeIds);
  let count = 0;
  edges.forEach(e => {
    if (set.has(e.source) && set.has(e.target)) count++;
  });
  return count;
}

// Build clusters starting from bidir pairs
const clusterMap = new Map(); // node -> cluster index
const clusters = [];

bidirPairs.forEach(([a, b]) => {
  const ca = clusterMap.get(a);
  const cb = clusterMap.get(b);
  if (ca !== undefined && cb !== undefined && ca === cb) return;
  if (ca !== undefined && cb === undefined) {
    clusters[ca].push(b);
    clusterMap.set(b, ca);
  } else if (cb !== undefined && ca === undefined) {
    clusters[cb].push(a);
    clusterMap.set(a, cb);
  } else if (ca === undefined && cb === undefined) {
    const idx = clusters.length;
    clusters.push([a, b]);
    clusterMap.set(a, idx);
    clusterMap.set(b, idx);
  } else {
    // Merge clusters
    const keep = Math.min(ca, cb);
    const remove = Math.max(ca, cb);
    clusters[remove].forEach(n => {
      clusterMap.set(n, keep);
      clusters[keep].push(n);
    });
    clusters[remove] = [];
  }
});

// Expand clusters: add nodes that connect to 2+ existing members
clusters.forEach((cluster, idx) => {
  if (cluster.length === 0) return;
  const clusterSet = new Set(cluster);
  const candidates = nodes.filter(n => !clusterSet.has(n.id));
  candidates.forEach(n => {
    let connections = 0;
    cluster.forEach(member => {
      if (edgeSet.has(n.id + '->' + member) || edgeSet.has(member + '->' + n.id)) {
        connections++;
      }
    });
    if (connections >= 2 && cluster.length < 5) {
      cluster.push(n.id);
      clusterMap.set(n.id, idx);
    }
  });
});

// Score and sort clusters
const scoredClusters = clusters
  .filter(c => c.length >= 2)
  .map(c => ({ nodes: c, edgeCount: edgesBetween(c) }))
  .sort((a, b) => b.edgeCount - a.edgeCount)
  .slice(0, 10);

// G. Layers
const layersOutput = {
  count: layers.length,
  list: layers.map(l => ({ id: l.id, name: l.name, description: l.description }))
};

// H. Node Summary Index
const nodeSummaryIndex = {};
nodes.forEach(n => {
  nodeSummaryIndex[n.id] = { name: n.name, type: n.type, summary: (n.summary || '').substring(0, 300) };
});

// Build output
const output = {
  scriptCompleted: true,
  entryPointCandidates,
  fanInRanking,
  fanOutRanking,
  bfsTraversal,
  nonCodeFiles,
  clusters: scoredClusters,
  layers: layersOutput,
  nodeSummaryIndex,
  totalNodes: nodes.length,
  totalEdges: edges.length
};

fs.writeFileSync(outputPath, JSON.stringify(output, null, 2));
console.log('Analysis complete. ' + nodes.length + ' nodes, ' + edges.length + ' edges analyzed.');
process.exit(0);
