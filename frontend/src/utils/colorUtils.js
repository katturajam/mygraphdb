/**
 * Color utility functions for graph visualization
 */

import { NODE_COLORS, EDGE_COLORS } from '../constants/graphConstants';

/**
 * Get color for a node label
 * @param {string} label - Node label (e.g., 'person', 'company')
 * @returns {string} Hex color code
 */
export const getColorForNodeLabel = (label) => {
  return NODE_COLORS[label] || NODE_COLORS.default;
};

/**
 * Get color for an edge label
 * @param {string} label - Edge label (e.g., 'knows', 'works_at')
 * @returns {string} Hex color code
 */
export const getColorForEdgeLabel = (label) => {
  return EDGE_COLORS[label] || EDGE_COLORS.default;
};

/**
 * Parse hex color to RGB values
 * @param {string} hex - Hex color code (e.g., '#61dafb')
 * @returns {Object} Object with r, g, b values
 */
export const hexToRgb = (hex) => {
  if (!hex || !hex.startsWith('#')) {
    return { r: 102, g: 102, b: 102 }; // Default gray
  }
  
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  
  return { r, g, b };
};

/**
 * Apply brightness adjustment to a color
 * @param {string} hexColor - Hex color code
 * @param {number} brightness - Brightness multiplier (0-1)
 * @returns {string} Adjusted hex color code
 */
export const adjustColorBrightness = (hexColor, brightness) => {
  const { r, g, b } = hexToRgb(hexColor);
  
  const newR = Math.min(255, Math.floor(r * brightness));
  const newG = Math.min(255, Math.floor(g * brightness));
  const newB = Math.min(255, Math.floor(b * brightness));
  
  return `#${newR.toString(16).padStart(2, '0')}${newG.toString(16).padStart(2, '0')}${newB.toString(16).padStart(2, '0')}`;
};

