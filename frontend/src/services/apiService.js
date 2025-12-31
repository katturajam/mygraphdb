/**
 * API Service Layer
 * Centralized API communication for the graph database
 */

import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:8080/api/graph';

// Create axios instance with default config
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Request interceptor for logging
apiClient.interceptors.request.use(
  (config) => {
    console.log(`[API] ${config.method?.toUpperCase()} ${config.url}`);
    return config;
  },
  (error) => {
    console.error('[API] Request error:', error);
    return Promise.reject(error);
  }
);

// Response interceptor for error handling
apiClient.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    const errorMessage = error.response?.data?.message || error.message || 'An unknown error occurred';
    console.error('[API] Response error:', errorMessage);
    return Promise.reject(new Error(errorMessage));
  }
);

/**
 * Graph API Service
 */
export const graphApiService = {
  /**
   * Get all graph data (nodes and edges)
   * @returns {Promise<Object>} Graph data with nodes and edges
   */
  async getAllGraphData() {
    try {
      const response = await apiClient.get('/all');
      if (response.data.success && response.data.data) {
        const data = response.data.data;
        return {
          nodes: Array.isArray(data.nodes) ? data.nodes : [],
          edges: Array.isArray(data.edges) ? data.edges : []
        };
      }
      throw new Error(response.data.message || 'Failed to load graph data');
    } catch (error) {
      console.error('Error fetching graph data:', error);
      throw error;
    }
  },

  /**
   * Initialize sample data
   * @returns {Promise<Object>} API response
   */
  async initializeSampleData() {
    try {
      const response = await apiClient.post('/init');
      if (!response.data.success) {
        throw new Error(response.data.message || 'Failed to initialize sample data');
      }
      return response.data;
    } catch (error) {
      console.error('Error initializing sample data:', error);
      throw error;
    }
  },

  /**
   * Create a new vertex
   * @param {string} label - Vertex label
   * @param {Object} properties - Vertex properties
   * @returns {Promise<Object>} Created vertex data
   */
  async createVertex(label, properties) {
    try {
      const response = await apiClient.post('/vertices', {
        label,
        properties
      });
      if (!response.data.success) {
        throw new Error(response.data.message || 'Failed to create vertex');
      }
      return response.data.data;
    } catch (error) {
      console.error('Error creating vertex:', error);
      throw error;
    }
  },

  /**
   * Create a new edge
   * @param {string} fromId - Source vertex ID
   * @param {string} label - Edge label
   * @param {string} toId - Target vertex ID
   * @param {Object} properties - Edge properties
   * @returns {Promise<Object>} Created edge data
   */
  async createEdge(fromId, label, toId, properties = {}) {
    try {
      const response = await apiClient.post('/edges', {
        fromId,
        label,
        toId,
        properties
      });
      if (!response.data.success) {
        throw new Error(response.data.message || 'Failed to create edge');
      }
      return response.data.data;
    } catch (error) {
      console.error('Error creating edge:', error);
      throw error;
    }
  },

  /**
   * Get all vertex labels
   * @returns {Promise<Array<string>>} Array of vertex labels
   */
  async getVertexLabels() {
    try {
      const response = await apiClient.get('/labels/vertices');
      if (response.data.success && response.data.data) {
        return Array.isArray(response.data.data) ? response.data.data : [];
      }
      return [];
    } catch (error) {
      console.error('Error fetching vertex labels:', error);
      return [];
    }
  },

  /**
   * Get all edge labels
   * @returns {Promise<Array<string>>} Array of edge labels
   */
  async getEdgeLabels() {
    try {
      const response = await apiClient.get('/labels/edges');
      if (response.data.success && response.data.data) {
        return Array.isArray(response.data.data) ? response.data.data : [];
      }
      return [];
    } catch (error) {
      console.error('Error fetching edge labels:', error);
      return [];
    }
  },

  /**
   * Clear all graph data (delete all vertices and edges)
   * WARNING: This is a destructive operation!
   * @returns {Promise<Object>} API response
   */
  async clearAllData() {
    try {
      const response = await apiClient.post('/clear');
      if (!response.data.success) {
        throw new Error(response.data.message || 'Failed to clear graph data');
      }
      return response.data;
    } catch (error) {
      console.error('Error clearing graph data:', error);
      throw error;
    }
  },

  /**
   * Health check
   * @returns {Promise<boolean>} True if API is healthy
   */
  async healthCheck() {
    try {
      const response = await apiClient.get('/health');
      return response.data.success === true;
    } catch (error) {
      console.error('Health check failed:', error);
      return false;
    }
  }
};

export default graphApiService;

