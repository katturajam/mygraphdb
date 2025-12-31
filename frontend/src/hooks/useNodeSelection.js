/**
 * Custom hook for managing node selection and properties panel
 */

import { useState, useRef, useCallback } from 'react';

export const useNodeSelection = () => {
  const [selectedNode, setSelectedNode] = useState(null);
  const [nodeProperties, setNodeProperties] = useState(null);
  const [neighborEdges, setNeighborEdges] = useState([]);
  const [propertiesPosition, setPropertiesPosition] = useState({ x: 0, y: 0 });
  const [isDraggingPanel, setIsDraggingPanel] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const panelHasBeenDraggedRef = useRef(false);

  /**
   * Select a node and show its properties
   */
  const selectNode = useCallback((nodeId, nodeData, connectedEdges, containerRect) => {
    setSelectedNode(nodeId);
    setNodeProperties(nodeData);
    setNeighborEdges(connectedEdges);
    
    // Only calculate new position if panel has not been manually dragged
    if (!panelHasBeenDraggedRef.current) {
      const panelWidth = 500;
      const panelHeight = 400;
      const padding = 20;
      
      // Position in right bottom corner
      const finalX = containerRect.width - panelWidth / 2 - padding;
      const finalY = containerRect.height - panelHeight / 2 - padding;
      
      setPropertiesPosition({ x: finalX, y: finalY });
    }
  }, []);

  /**
   * Clear node selection
   */
  const clearSelection = useCallback(() => {
    setSelectedNode(null);
    setNodeProperties(null);
    setNeighborEdges([]);
    panelHasBeenDraggedRef.current = false;
  }, []);

  /**
   * Start dragging the properties panel
   */
  const startDraggingPanel = useCallback((e, panelElement) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingPanel(true);
    panelHasBeenDraggedRef.current = true;
    
    const panelRect = panelElement.getBoundingClientRect();
    setDragOffset({
      x: e.clientX - panelRect.left,
      y: e.clientY - panelRect.top
    });
  }, []);

  /**
   * Update panel position during drag
   */
  const updatePanelPosition = useCallback((clientX, clientY, containerRect) => {
    const panelElement = document.querySelector('.node-properties-panel');
    const panelWidth = panelElement ? panelElement.offsetWidth : 500;
    const panelHeight = panelElement ? panelElement.offsetHeight : 400;
    
    const halfWidth = panelWidth / 2;
    const halfHeight = panelHeight / 2;
    
    const newX = clientX - dragOffset.x + halfWidth;
    const newY = clientY - dragOffset.y + halfHeight;
    
    const padding = 10;
    const minX = halfWidth + padding;
    const maxX = window.innerWidth - halfWidth - padding;
    const minY = halfHeight + padding;
    const maxY = window.innerHeight - halfHeight - padding;
    
    const clampedX = Math.max(minX, Math.min(newX, maxX));
    const clampedY = Math.max(minY, Math.min(newY, maxY));
    
    if (containerRect) {
      setPropertiesPosition({ 
        x: clampedX - containerRect.left, 
        y: clampedY - containerRect.top 
      });
    } else {
      setPropertiesPosition({ x: clampedX, y: clampedY });
    }
  }, [dragOffset]);

  /**
   * Stop dragging the properties panel
   */
  const stopDraggingPanel = useCallback(() => {
    setIsDraggingPanel(false);
  }, []);

  return {
    selectedNode,
    nodeProperties,
    neighborEdges,
    propertiesPosition,
    isDraggingPanel,
    panelHasBeenDraggedRef,
    selectNode,
    clearSelection,
    startDraggingPanel,
    updatePanelPosition,
    stopDraggingPanel
  };
};

