/**
 * Layout utility functions for graph visualization
 */

import { LAYOUT_CONFIG, NETWORK_STYLES } from '../constants/graphConstants';

/**
 * Apply network layout to graph nodes
 * @param {Object} graph - Graphology graph instance
 * @param {string} style - Layout style (force, star, hierarchy, ring, social, random)
 * @param {Object} graphData - Original graph data (optional)
 */
export const applyNetworkLayout = (graph, style, graphData = null) => {
  const nodes = Array.from(graph.nodes());
  const nodeCount = nodes.length;
  
  if (nodeCount === 0) return;
  
  switch (style) {
    case NETWORK_STYLES.STAR:
      applyStarLayout(graph, nodes, nodeCount);
      break;
      
    case NETWORK_STYLES.HIERARCHY:
      applyHierarchyLayout(graph, nodes, nodeCount);
      break;
      
    case NETWORK_STYLES.RING:
      applyRingLayout(graph, nodes, nodeCount);
      break;
      
    case NETWORK_STYLES.SOCIAL:
      applySocialLayout(graph, nodes, nodeCount);
      break;
      
    case NETWORK_STYLES.RANDOM:
      applyRandomLayout(graph, nodes);
      break;
      
    case NETWORK_STYLES.FORCE:
    default:
      applyForceLayout(graph, nodes);
      break;
  }
};

/**
 * Star network layout: central hub with nodes arranged in a circle
 */
const applyStarLayout = (graph, nodes, nodeCount) => {
  const hubNode = nodes[0];
  graph.setNodeAttribute(hubNode, 'x', 0);
  graph.setNodeAttribute(hubNode, 'y', 0);
  
  const radius = LAYOUT_CONFIG.star.radius;
  for (let i = 1; i < nodeCount; i++) {
    const angle = ((i - 1) * 2 * Math.PI) / (nodeCount - 1);
    graph.setNodeAttribute(nodes[i], 'x', Math.cos(angle) * radius);
    graph.setNodeAttribute(nodes[i], 'y', Math.sin(angle) * radius);
  }
};

/**
 * Hierarchical tree layout
 */
const applyHierarchyLayout = (graph, nodes, nodeCount) => {
  const levels = Math.ceil(Math.log2(nodeCount + 1));
  const rootNode = nodes[0];
  graph.setNodeAttribute(rootNode, 'x', 0);
  graph.setNodeAttribute(rootNode, 'y', -levels * LAYOUT_CONFIG.hierarchy.levelSpacing);
  
  let nodeIndex = 1;
  for (let level = 1; level < levels && nodeIndex < nodeCount; level++) {
    const nodesInLevel = Math.min(Math.pow(2, level), nodeCount - nodeIndex);
    
    for (let i = 0; i < nodesInLevel && nodeIndex < nodeCount; i++) {
      const x = (i - (nodesInLevel - 1) / 2) * LAYOUT_CONFIG.hierarchy.levelSpacing;
      const y = -levels * LAYOUT_CONFIG.hierarchy.levelSpacing + level * LAYOUT_CONFIG.hierarchy.levelSpacing;
      graph.setNodeAttribute(nodes[nodeIndex], 'x', x);
      graph.setNodeAttribute(nodes[nodeIndex], 'y', y);
      nodeIndex++;
    }
  }
};

/**
 * Ring network layout: nodes arranged in a circle
 */
const applyRingLayout = (graph, nodes, nodeCount) => {
  const ringRadius = Math.max(
    LAYOUT_CONFIG.ring.baseRadius, 
    nodeCount * LAYOUT_CONFIG.ring.radiusMultiplier
  );
  
  for (let i = 0; i < nodeCount; i++) {
    const angle = (i * 2 * Math.PI) / nodeCount;
    graph.setNodeAttribute(nodes[i], 'x', Math.cos(angle) * ringRadius);
    graph.setNodeAttribute(nodes[i], 'y', Math.sin(angle) * ringRadius);
  }
};

/**
 * Social network layout: clustered communities
 */
const applySocialLayout = (graph, nodes, nodeCount) => {
  const communities = LAYOUT_CONFIG.social.communities;
  const nodesPerCommunity = Math.ceil(nodeCount / communities);
  
  for (let comm = 0; comm < communities; comm++) {
    const startIdx = comm * nodesPerCommunity;
    const endIdx = Math.min(startIdx + nodesPerCommunity, nodeCount);
    const commNodes = nodes.slice(startIdx, endIdx);
    const commSize = commNodes.length;
    const commAngle = (comm * 2 * Math.PI) / communities;
    const commCenterX = Math.cos(commAngle) * LAYOUT_CONFIG.social.communityRadius;
    const commCenterY = Math.sin(commAngle) * LAYOUT_CONFIG.social.communityRadius;
    
    commNodes.forEach((node, idx) => {
      const localAngle = (idx * 2 * Math.PI) / commSize;
      const localRadius = LAYOUT_CONFIG.social.localRadius;
      graph.setNodeAttribute(node, 'x', commCenterX + Math.cos(localAngle) * localRadius);
      graph.setNodeAttribute(node, 'y', commCenterY + Math.sin(localAngle) * localRadius);
    });
  }
};

/**
 * Random layout: random positions (will be refined by force layout)
 */
const applyRandomLayout = (graph, nodes) => {
  nodes.forEach(node => {
    graph.setNodeAttribute(node, 'x', (Math.random() - 0.5) * 10);
    graph.setNodeAttribute(node, 'y', (Math.random() - 0.5) * 10);
  });
};

/**
 * Force-directed layout: initial random positions
 */
const applyForceLayout = (graph, nodes) => {
  nodes.forEach(node => {
    graph.setNodeAttribute(node, 'x', (Math.random() - 0.5) * 10);
    graph.setNodeAttribute(node, 'y', (Math.random() - 0.5) * 10);
  });
};

