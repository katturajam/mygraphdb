/**
 * Graph Database UI - Constants
 * Centralized configuration and constants for the graph visualization system
 */

export const NODE_COLORS = {
  person: '#61dafb',
  company: '#ff6b6b',
  location: '#4ecdc4',
  university: '#95e1d3',
  default: '#a8a8a8'
};

export const EDGE_COLORS = {
  knows: '#888',
  works_at: '#ffa500',
  lives_in: '#4ecdc4',
  studied_at: '#9b59b6',
  manages: '#e74c3c',
  collaborates_with: '#3498db',
  follows: '#1abc9c',
  owns: '#f39c12',
  invests_in: '#2ecc71',
  partners_with: '#e67e22',
  default: '#666'
};

export const NETWORK_STYLES = {
  FORCE: 'force',
  STAR: 'star',
  HIERARCHY: 'hierarchy',
  RING: 'ring',
  SOCIAL: 'social',
  RANDOM: 'random'
};

export const NETWORK_STYLE_LABELS = {
  [NETWORK_STYLES.FORCE]: 'Force-Directed',
  [NETWORK_STYLES.STAR]: 'Star Network',
  [NETWORK_STYLES.HIERARCHY]: 'Hierarchical',
  [NETWORK_STYLES.RING]: 'Ring Network',
  [NETWORK_STYLES.SOCIAL]: 'Social (Clustered)',
  [NETWORK_STYLES.RANDOM]: 'Random'
};

export const SIGMA_CONFIG = {
  allowInvalidContainer: true,
  renderLabels: true,
  labelFont: 'Arial',
  labelSize: 12,
  labelWeight: 'bold',
  labelColor: { attribute: 'color', defaultValue: '#fff' },
  defaultNodeColor: '#61dafb',
  defaultEdgeColor: '#666',
  minCameraRatio: 0.1,
  maxCameraRatio: 10,
  renderEdgeLabels: true,
  edgeLabelFont: 'Arial',
  edgeLabelSize: 11,
  edgeLabelWeight: 'bold',
  edgeLabelColor: { attribute: 'color', defaultValue: '#fff' },
  defaultEdgeType: 'arrow'
};

export const NODE_DEFAULTS = {
  size: 15,
  defaultSize: 15
};

export const EDGE_DEFAULTS = {
  size: 1.5,
  defaultSize: 1.5,
  highlightedSize: 3
};

export const ANIMATION_CONFIG = {
  speed: 0.02,
  flowOffsetStep: 0.02
};

export const LAYOUT_CONFIG = {
  star: {
    radius: 3
  },
  hierarchy: {
    levelSpacing: 1.5
  },
  ring: {
    baseRadius: 3,
    radiusMultiplier: 0.3
  },
  social: {
    communities: 3,
    localRadius: 0.8,
    communityRadius: 2
  }
};

export const PANEL_CONFIG = {
  width: 500,
  height: 400,
  padding: 20,
  defaultPosition: {
    x: 'right',
    y: 'bottom'
  }
};

export const MESSAGE_TIMEOUT = {
  SUCCESS: 3000,
  ERROR: 5000
};

