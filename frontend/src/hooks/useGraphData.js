/**
 * Custom hook for managing graph data and API operations
 */

import { useState, useCallback, useEffect } from 'react';
import graphApiService from '../services/apiService';
import { MESSAGE_TIMEOUT } from '../constants/graphConstants';

export const useGraphData = () => {
  const [graphData, setGraphData] = useState({ nodes: [], edges: [] });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState(null);

  /**
   * Fetch all graph data from the API
   */
  const fetchGraphData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await graphApiService.getAllGraphData();
      setGraphData(data);
    } catch (err) {
      const errorMsg = err.message || 'Failed to fetch graph data';
      setError(errorMsg);
      setGraphData({ nodes: [], edges: [] });
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Fetch graph data on initial mount
   */
  useEffect(() => {
    fetchGraphData().catch(err => {
      console.error('Initial data fetch failed:', err);
      setError('Unable to connect to server. Please ensure the backend is running.');
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Run once on mount

  /**
   * Initialize sample data
   */
  const initializeSampleData = useCallback(async () => {
    setLoading(true);
    setError(null);
    setMessage(null);
    
    try {
      await graphApiService.initializeSampleData();
      setMessage('Sample data initialized successfully');
      
      // Auto-remove message after timeout
      setTimeout(() => {
        setMessage(null);
      }, MESSAGE_TIMEOUT.SUCCESS);
      
      // Wait a bit for data to be committed, then fetch
      setTimeout(async () => {
        await fetchGraphData();
      }, 1000);
    } catch (err) {
      const errorMsg = err.message || 'Failed to initialize sample data';
      setError(errorMsg);
      
      // Still try to fetch existing data
      setTimeout(async () => {
        await fetchGraphData();
      }, 500);
    } finally {
      setLoading(false);
    }
  }, [fetchGraphData]);

  /**
   * Create a new vertex
   */
  const createVertex = useCallback(async (label, properties) => {
    setLoading(true);
    setError(null);
    setMessage(null);
    
    try {
      await graphApiService.createVertex(label, properties);
      setMessage('Vertex created successfully');
      
      // Auto-remove message after timeout
      setTimeout(() => {
        setMessage(null);
      }, MESSAGE_TIMEOUT.SUCCESS);
      
      await fetchGraphData();
    } catch (err) {
      const errorMsg = err.message || 'Failed to create vertex';
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  }, [fetchGraphData]);

  /**
   * Create a new edge
   */
  const createEdge = useCallback(async (fromId, label, toId, properties = {}) => {
    setLoading(true);
    setError(null);
    setMessage(null);
    
    try {
      await graphApiService.createEdge(fromId, label, toId, properties);
      setMessage('Edge created successfully');
      
      // Auto-remove message after timeout
      setTimeout(() => {
        setMessage(null);
      }, MESSAGE_TIMEOUT.SUCCESS);
      
      await fetchGraphData();
    } catch (err) {
      const errorMsg = err.message || 'Failed to create edge';
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  }, [fetchGraphData]);

  /**
   * Clear all graph data (reset to empty state)
   */
  const clearAllData = useCallback(async () => {
    setLoading(true);
    setError(null);
    setMessage(null);
    
    try {
      await graphApiService.clearAllData();
      setMessage('All graph data cleared successfully');
      
      // Auto-remove message after timeout
      setTimeout(() => {
        setMessage(null);
      }, MESSAGE_TIMEOUT.SUCCESS);
      
      // Clear local state and refresh
      setGraphData({ nodes: [], edges: [] });
      await fetchGraphData();
    } catch (err) {
      const errorMsg = err.message || 'Failed to clear graph data';
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  }, [fetchGraphData]);

  /**
   * Clear error message
   */
  const clearError = useCallback(() => {
    setError(null);
  }, []);

  /**
   * Clear success message
   */
  const clearMessage = useCallback(() => {
    setMessage(null);
  }, []);

  return {
    graphData,
    loading,
    error,
    message,
    fetchGraphData,
    initializeSampleData,
    createVertex,
    createEdge,
    clearAllData,
    clearError,
    clearMessage
  };
};

