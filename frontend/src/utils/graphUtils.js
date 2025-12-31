/**
 * Graph utility functions for data transformation and manipulation
 */

/**
 * Get display label for a node
 * @param {Object} node - Node object with properties
 * @param {boolean} showLabels - Whether to show labels
 * @returns {string} Display label
 */
export const getNodeDisplayLabel = (node, showLabels = true) => {
  if (!showLabels) return '';
  
  if (node?.properties?.name) {
    return node.properties.name;
  }
  
  return node?.label || 'node';
};

/**
 * Get display label for an edge
 * @param {Object} edge - Edge object with properties
 * @param {boolean} showLabels - Whether to show labels
 * @returns {string} Display label
 */
export const getEdgeDisplayLabel = (edge, showLabels = true) => {
  if (!showLabels) return '';
  
  return edge?.label || 'edge';
};

/**
 * Validate graph data structure
 * @param {Object} graphData - Graph data object
 * @returns {boolean} True if valid
 */
export const validateGraphData = (graphData) => {
  if (!graphData) return false;
  if (!Array.isArray(graphData.nodes)) return false;
  if (!Array.isArray(graphData.edges)) return false;
  return true;
};

/**
 * Get node by ID from graph data
 * @param {Object} graphData - Graph data object
 * @param {string} nodeId - Node ID
 * @returns {Object|null} Node object or null
 */
export const getNodeById = (graphData, nodeId) => {
  if (!validateGraphData(graphData)) return null;
  
  return graphData.nodes.find(node => String(node.id) === String(nodeId)) || null;
};

/**
 * Get edges connected to a node
 * @param {Object} graphData - Graph data object
 * @param {string} nodeId - Node ID
 * @returns {Array} Array of edge objects
 */
export const getNodeEdges = (graphData, nodeId) => {
  if (!validateGraphData(graphData)) return [];
  
  return graphData.edges.filter(
    edge => String(edge.source) === String(nodeId) || String(edge.target) === String(nodeId)
  );
};

/**
 * Get neighbors of a node
 * @param {Object} graphData - Graph data object
 * @param {string} nodeId - Node ID
 * @returns {Array} Array of neighbor node objects
 */
export const getNodeNeighbors = (graphData, nodeId) => {
  const edges = getNodeEdges(graphData, nodeId);
  const neighborIds = new Set();
  
  edges.forEach(edge => {
    if (String(edge.source) === String(nodeId)) {
      neighborIds.add(edge.target);
    } else {
      neighborIds.add(edge.source);
    }
  });
  
  return Array.from(neighborIds)
    .map(id => getNodeById(graphData, id))
    .filter(node => node !== null);
};

