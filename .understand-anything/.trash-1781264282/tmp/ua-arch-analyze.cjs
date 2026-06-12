#!/usr/bin/env node
'use strict';

const fs = require('fs');

const inputPath = process.argv[2];
const outputPath = process.argv[3];

if (!inputPath || !outputPath) {
  console.error('Usage: node ua-arch-analyze.js <input.json> <output.json>');
  process.exit(1);
}

let input;
try {
  input = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
} catch (e) {
  console.error('Failed to read/parse input:', e.message);
  process.exit(1);
}

const { fileNodes, importEdges, allEdges } = input;

// Build lookup maps
const nodeById = {};
fileNodes.forEach(n => { nodeById[n.id] = n; });

function getFilePath(nodeId) {
  return nodeById[nodeId] ? nodeById[nodeId].filePath : null;
}

function getNodeType(nodeId) {
  return nodeById[nodeId] ? nodeById[nodeId].type : null;
}

function getGroup(nodeId) {
  for (const [group, ids] of Object.entries(directoryGroups)) {
    if (ids.includes(nodeId)) return group;
  }
  return null;
}

// A. Directory Grouping
const filePaths = fileNodes.map(n => n.filePath).filter(Boolean);
const srcPaths = filePaths.filter(p => p.startsWith('src/'));
const commonPrefix = srcPaths.length > 0 ? 'src/' : '';

const directoryGroups = {};
const rootFiles = [];

fileNodes.forEach(node => {
  const fp = node.filePath;
  if (!fp) return;

  if (commonPrefix && fp.startsWith(commonPrefix)) {
    const relativePath = fp.slice(commonPrefix.length);
    const parts = relativePath.split('/');
    if (parts.length <= 1) {
      if (!directoryGroups['src-root']) directoryGroups['src-root'] = [];
      directoryGroups['src-root'].push(node.id);
    } else {
      const group = parts[0];
      if (!directoryGroups[group]) directoryGroups[group] = [];
      directoryGroups[group].push(node.id);
    }
  } else {
    const parts = fp.split('/');
    if (parts.length <= 1) {
      rootFiles.push(node.id);
    } else {
      const group = parts[0];
      if (!directoryGroups[group]) directoryGroups[group] = [];
      directoryGroups[group].push(node.id);
    }
  }
});

if (rootFiles.length > 0) {
  directoryGroups['root'] = rootFiles;
}

// B. Node Type Grouping
const nodeTypeGroups = {};
fileNodes.forEach(node => {
  if (!nodeTypeGroups[node.type]) nodeTypeGroups[node.type] = [];
  nodeTypeGroups[node.type].push(node.id);
});

// C. Import Adjacency - fan out / fan in
const fileFanOut = {};
const fileFanIn = {};

importEdges.forEach(edge => {
  fileFanOut[edge.source] = (fileFanOut[edge.source] || 0) + 1;
  fileFanIn[edge.target] = (fileFanIn[edge.target] || 0) + 1;
});

// E. Inter-Group Import Frequency
const groupImportCounts = {};
importEdges.forEach(edge => {
  const fromGroup = getGroup(edge.source);
  const toGroup = getGroup(edge.target);
  if (!fromGroup || !toGroup || fromGroup === toGroup) return;
  const key = `${fromGroup}->${toGroup}`;
  groupImportCounts[key] = (groupImportCounts[key] || 0) + 1;
});

const interGroupImports = [];
for (const [key, count] of Object.entries(groupImportCounts)) {
  const [from, to] = key.split('->');
  interGroupImports.push({ from, to, count });
}

// F. Intra-Group Import Density
const intraGroupDensity = {};
for (const [group, ids] of Object.entries(directoryGroups)) {
  let internalEdges = 0;
  let totalEdges = 0;
  importEdges.forEach(edge => {
    const fg = getGroup(edge.source);
    const tg = getGroup(edge.target);
    if (fg === group || tg === group) {
      totalEdges++;
      if (fg === group && tg === group) internalEdges++;
    }
  });
  intraGroupDensity[group] = {
    internalEdges,
    totalEdges,
    density: totalEdges > 0 ? +(internalEdges / totalEdges).toFixed(3) : 0
  };
}

// D. Cross-Category Dependency Analysis
const crossCategoryMap = {};
allEdges.forEach(edge => {
  const fromType = getNodeType(edge.source);
  const toType = getNodeType(edge.target);
  if (!fromType || !toType) return;
  const key = `${fromType}->${toType}:${edge.type}`;
  if (!crossCategoryMap[key]) {
    crossCategoryMap[key] = { fromType, toType, edgeType: edge.type, count: 0 };
  }
  crossCategoryMap[key].count++;
});
const crossCategoryEdges = Object.values(crossCategoryMap);

// G. Directory Pattern Matching
const patternMap = {
  'routes': 'api', 'api': 'api', 'controllers': 'api', 'endpoints': 'api', 'handlers': 'api',
  'services': 'service', 'core': 'service', 'lib': 'service', 'domain': 'service', 'logic': 'service',
  'models': 'data', 'db': 'data', 'data': 'data', 'persistence': 'data', 'repository': 'data', 'entities': 'data',
  'components': 'ui', 'views': 'ui', 'pages': 'ui', 'ui': 'ui', 'layouts': 'ui', 'screens': 'ui',
  'middleware': 'middleware', 'plugins': 'middleware', 'interceptors': 'middleware', 'guards': 'middleware',
  'utils': 'utility', 'helpers': 'utility', 'common': 'utility', 'shared': 'utility', 'tools': 'utility',
  'config': 'config', 'constants': 'config', 'env': 'config', 'settings': 'config',
  '__tests__': 'test', 'test': 'test', 'tests': 'test', 'spec': 'test', 'specs': 'test',
  'types': 'types', 'interfaces': 'types', 'schemas': 'types', 'contracts': 'types', 'dtos': 'types',
  'hooks': 'hooks',
  'store': 'state', 'state': 'state', 'reducers': 'state', 'actions': 'state', 'slices': 'state',
  'assets': 'assets', 'static': 'assets', 'public': 'assets',
  'migrations': 'data',
  'management': 'config', 'commands': 'config',
  'register': 'api',
  'docs': 'documentation', 'documentation': 'documentation', 'wiki': 'documentation',
  'deploy': 'infrastructure', 'deployment': 'infrastructure', 'infra': 'infrastructure', 'infrastructure': 'infrastructure',
  '.github': 'ci-cd', '.gitlab': 'ci-cd',
  'docker': 'infrastructure',
  'sql': 'data', 'database': 'data', 'schema': 'data'
};

const patternMatches = {};
for (const group of Object.keys(directoryGroups)) {
  patternMatches[group] = patternMap[group.toLowerCase()] || 'unknown';
}

// H. Deployment Topology
const deploymentTopology = {
  hasDockerfile: fileNodes.some(n => n.name === 'Dockerfile' || n.name.startsWith('docker-compose')),
  hasCompose: fileNodes.some(n => n.name.startsWith('docker-compose')),
  hasK8s: fileNodes.some(n => n.filePath.includes('k8s') || n.filePath.includes('kubernetes')),
  hasTerraform: fileNodes.some(n => n.filePath.includes('terraform') || n.name.endsWith('.tf')),
  hasCI: fileNodes.some(n => n.filePath.includes('.github/workflows') || n.name === 'Jenkinsfile'),
  infraFiles: fileNodes.filter(n =>
    n.type === 'service' || n.name === 'Dockerfile' || n.name.startsWith('docker-compose')
  ).map(n => n.filePath)
};

// I. Data Pipeline
const dataPipeline = {
  schemaFiles: fileNodes.filter(n => n.name.endsWith('.sql') || n.name.endsWith('.graphql') || n.name.endsWith('.proto')).map(n => n.filePath),
  migrationFiles: fileNodes.filter(n => n.filePath.includes('migrations')).map(n => n.filePath),
  dataModelFiles: fileNodes.filter(n => n.filePath.includes('models') || n.filePath.includes('entities')).map(n => n.filePath),
  apiHandlerFiles: fileNodes.filter(n => n.filePath.includes('routes') || n.filePath.includes('controllers') || n.filePath.includes('handlers')).map(n => n.filePath)
};

// J. Documentation Coverage
const allGroupNames = Object.keys(directoryGroups);
const groupsWithDocs = allGroupNames.filter(g => {
  return directoryGroups[g].some(id => {
    const node = nodeById[id];
    return node && node.type === 'document';
  });
});

const docCoverage = {
  groupsWithDocs: groupsWithDocs.length,
  totalGroups: allGroupNames.length,
  coverageRatio: allGroupNames.length > 0 ? +(groupsWithDocs.length / allGroupNames.length).toFixed(2) : 0,
  undocumentedGroups: allGroupNames.filter(g => !groupsWithDocs.includes(g))
};

// K. Dependency Direction
const depCounts = {};
interGroupImports.forEach(({ from, to, count }) => {
  depCounts[`${from}->${to}`] = count;
});

const dependencyDirection = [];
const seen = new Set();
for (const [key, count] of Object.entries(depCounts)) {
  const [from, to] = key.split('->');
  const reverseKey = `${to}->${from}`;
  const reverseCount = depCounts[reverseKey] || 0;
  const dirKey = count > reverseCount ? `${from}->${to}` : `${to}->${from}`;
  if (!seen.has(dirKey)) {
    seen.add(dirKey);
    const [dep, depends] = dirKey.split('->');
    dependencyDirection.push({ dependent: dep, dependsOn: depends });
  }
}

// File stats
const fileStats = {
  totalFileNodes: fileNodes.length,
  filesPerGroup: {},
  nodeTypeCounts: {}
};
for (const [group, ids] of Object.entries(directoryGroups)) {
  fileStats.filesPerGroup[group] = ids.length;
}
for (const [type, ids] of Object.entries(nodeTypeGroups)) {
  fileStats.nodeTypeCounts[type] = ids.length;
}

// Output
const result = {
  scriptCompleted: true,
  directoryGroups,
  nodeTypeGroups,
  crossCategoryEdges,
  interGroupImports,
  intraGroupDensity,
  patternMatches,
  deploymentTopology,
  dataPipeline,
  docCoverage,
  dependencyDirection,
  fileStats,
  fileFanIn,
  fileFanOut
};

try {
  fs.writeFileSync(outputPath, JSON.stringify(result, null, 2));
  console.log('Analysis complete. Output written to', outputPath);
  process.exit(0);
} catch (e) {
  console.error('Failed to write output:', e.message);
  process.exit(1);
}
