import React, { useEffect, useRef, useState } from 'react';
import Sigma from 'sigma';
import { MultiGraph } from 'graphology';
import { EdgeRectangleProgram, EdgeArrowProgram } from 'sigma/rendering';
import ForceSupervisor from 'graphology-layout-force/worker';
import './GraphVisualization.css';

const GraphVisualization = ({ graphData, loading }) => {
  const containerRef = useRef(null);
  const sigmaRef = useRef(null);
  const graphRef = useRef(null);
  const layoutRef = useRef(null); // Store layout reference for mouse handlers
  const nodeDataMapRef = useRef(new Map());
  const edgeDataMapRef = useRef(new Map());
  const highlightedEdgesRef = useRef(new Set());
  const panelHasBeenDraggedRef = useRef(false); // Track if panel has been manually positioned
  const animationFrameRef = useRef(null); // For edge animation
  const animationTimeRef = useRef(0); // Animation timestamp
  const [selectedNode, setSelectedNode] = useState(null);
  const [nodeProperties, setNodeProperties] = useState(null);
  const [neighborEdges, setNeighborEdges] = useState([]);
  const [propertiesPosition, setPropertiesPosition] = useState({ x: 0, y: 0 });
  const [isDraggingPanel, setIsDraggingPanel] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [showNodeLabels, setShowNodeLabels] = useState(true);
  const [showRelationshipLabels, setShowRelationshipLabels] = useState(true);
  const [showLabelControls, setShowLabelControls] = useState(false);
  const [networkStyle, setNetworkStyle] = useState('star'); // 'force', 'star', 'social', 'hierarchy', 'ring', 'random'
  const [showPropertiesPanel, setShowPropertiesPanel] = useState(false); // Toggle properties panel visibility - default unchecked

  // Apply different network layout styles
  const applyNetworkLayout = (graph, style, graphData) => {
    const nodes = Array.from(graph.nodes());
    const nodeCount = nodes.length;
    
    if (nodeCount === 0) return;
    
    switch (style) {
      case 'star':
        // Star network: central hub with nodes arranged in a circle
        const hubNode = nodes[0];
        graph.setNodeAttribute(hubNode, 'x', 0);
        graph.setNodeAttribute(hubNode, 'y', 0);
        
        for (let i = 1; i < nodeCount; i++) {
          const angle = ((i - 1) * 2 * Math.PI) / (nodeCount - 1);
          const radius = 3;
          graph.setNodeAttribute(nodes[i], 'x', Math.cos(angle) * radius);
          graph.setNodeAttribute(nodes[i], 'y', Math.sin(angle) * radius);
        }
        break;
        
      case 'hierarchy':
        // Hierarchical tree layout
        const levels = Math.ceil(Math.log2(nodeCount + 1));
        const rootNode = nodes[0];
        graph.setNodeAttribute(rootNode, 'x', 0);
        graph.setNodeAttribute(rootNode, 'y', -levels * 1.5);
        
        let nodeIndex = 1;
        for (let level = 1; level < levels && nodeIndex < nodeCount; level++) {
          const nodesInLevel = Math.min(Math.pow(2, level), nodeCount - nodeIndex);
          
          for (let i = 0; i < nodesInLevel && nodeIndex < nodeCount; i++) {
            const x = (i - (nodesInLevel - 1) / 2) * 1.5;
            const y = -levels * 1.5 + level * 1.5;
            graph.setNodeAttribute(nodes[nodeIndex], 'x', x);
            graph.setNodeAttribute(nodes[nodeIndex], 'y', y);
            nodeIndex++;
          }
        }
        break;
        
      case 'ring':
        // Ring network: nodes arranged in a circle
        const ringRadius = Math.max(3, nodeCount * 0.3);
        for (let i = 0; i < nodeCount; i++) {
          const angle = (i * 2 * Math.PI) / nodeCount;
          graph.setNodeAttribute(nodes[i], 'x', Math.cos(angle) * ringRadius);
          graph.setNodeAttribute(nodes[i], 'y', Math.sin(angle) * ringRadius);
        }
        break;
        
      case 'social':
        // Social network: clustered communities
        const communities = 3;
        const nodesPerCommunity = Math.ceil(nodeCount / communities);
        
        for (let comm = 0; comm < communities; comm++) {
          const startIdx = comm * nodesPerCommunity;
          const endIdx = Math.min(startIdx + nodesPerCommunity, nodeCount);
          const commNodes = nodes.slice(startIdx, endIdx);
          const commSize = commNodes.length;
          const commAngle = (comm * 2 * Math.PI) / communities;
          const commCenterX = Math.cos(commAngle) * 2;
          const commCenterY = Math.sin(commAngle) * 2;
          
          commNodes.forEach((node, idx) => {
            const localAngle = (idx * 2 * Math.PI) / commSize;
            const localRadius = 0.8;
            graph.setNodeAttribute(node, 'x', commCenterX + Math.cos(localAngle) * localRadius);
            graph.setNodeAttribute(node, 'y', commCenterY + Math.sin(localAngle) * localRadius);
          });
        }
        break;
        
      case 'random':
        // Random positions (will be refined by force layout)
        nodes.forEach(node => {
          graph.setNodeAttribute(node, 'x', (Math.random() - 0.5) * 10);
          graph.setNodeAttribute(node, 'y', (Math.random() - 0.5) * 10);
        });
        break;
        
      case 'force':
      default:
        // Force-directed layout (default) - initial random positions
        nodes.forEach(node => {
          graph.setNodeAttribute(node, 'x', (Math.random() - 0.5) * 10);
          graph.setNodeAttribute(node, 'y', (Math.random() - 0.5) * 10);
        });
        break;
    }
  };

  useEffect(() => {
    // Capture container element to avoid ref changes in cleanup
    const container = containerRef.current;
    if (!container) return;
    if (!graphData || !graphData.nodes) return;

    // Create graphology graph (using MultiGraph to support parallel edges)
    const graph = new MultiGraph();
    graphRef.current = graph;
    
    // Store original node data for property display
    const nodeDataMap = new Map();
    const edgeDataMap = new Map();
    
    // Store maps in refs so they're accessible in other effects
    nodeDataMapRef.current = nodeDataMap;
    edgeDataMapRef.current = edgeDataMap;
    graphRef.current = graph;

    // Add nodes
    if (Array.isArray(graphData.nodes)) {
      graphData.nodes.forEach(node => {
        if (node && node.id) {
          try {
            // Store original node data for property display
            nodeDataMap.set(String(node.id), node);
            
            // Determine display label based on node type and properties
            // Conditionally set label text based on showNodeLabels setting
            let displayLabel = '';
            if (showNodeLabels) {
              displayLabel = node.label || 'node';
              if (node.properties) {
                // For all node types, use 'name' property if available
                if (node.properties.name) {
                  displayLabel = node.properties.name;
                }
              }
            }
            
            // Extract properties but exclude 'type' to avoid conflict with Sigma.js node types
            const { type, ...nodeProperties } = node.properties || {};
            
            // Initial position will be set based on network style
            const nodeData = {
              label: displayLabel, // Empty string if showNodeLabels is false
              size: 15,
              color: getColorForLabel(node.label),
              x: 0, // Will be set by layout
              y: 0, // Will be set by layout
              // Store all properties (except 'type') for display in the properties panel
              properties: node.properties || {},
              // Spread other properties for potential use, but exclude 'type'
              ...nodeProperties
            };
            graph.addNode(String(node.id), nodeData);
          } catch (err) {
            console.warn('Error adding node:', node, err);
          }
        }
      });
    }

    // Add edges
    if (Array.isArray(graphData.edges)) {
      graphData.edges.forEach(edge => {
        if (edge && edge.source && edge.target) {
          try {
            const sourceId = String(edge.source);
            const targetId = String(edge.target);
            if (graph.hasNode(sourceId) && graph.hasNode(targetId)) {
              // Extract properties but exclude 'type' to avoid conflict with Sigma.js edge types
              const { type, ...edgeProperties } = edge.properties || {};
              
              // Get edge color based on label
              const edgeColor = getColorForEdgeLabel(edge.label);
              // Conditionally set edge label text based on showRelationshipLabels setting
              const edgeLabelText = showRelationshipLabels ? (edge.label || 'edge') : '';
              const graphEdgeId = graph.addEdge(sourceId, targetId, {
                label: edgeLabelText, // Empty string if showRelationshipLabels is false
                color: edgeColor,
                size: 1.5, // Reduced line thickness
                type: 'arrow', // Use arrow type to show direction
                originalColor: edgeColor, // Store original color for highlight restoration
                originalSize: 1.5, // Store original size for highlight restoration
                // Store all properties (including 'type') for display in the properties panel
                properties: edge.properties || {},
                // Spread other properties for potential use, but exclude 'type'
                ...edgeProperties
              });
              // Store mapping from Graphology edge ID to original edge data
              // This is the key we'll use when iterating with graph.forEachEdge
              edgeDataMap.set(graphEdgeId, edge);
            }
          } catch (err) {
            console.warn('Error adding edge:', edge, err);
          }
        }
      });
    }

    // Initialize Sigma only if we have nodes
    if (graph.order === 0) {
      console.warn('Graph has no nodes, skipping Sigma initialization');
      return;
    }

    if (sigmaRef.current) {
      sigmaRef.current.kill();
      sigmaRef.current = null;
    }

    try {
      const sigma = new Sigma(graph, container, {
        allowInvalidContainer: true,
        // Always enable label rendering - we control visibility through label text content
        renderLabels: true,
        labelFont: 'Arial',
        labelSize: 12,
        labelWeight: 'bold',
        labelColor: { attribute: 'color', defaultValue: '#fff' },
            defaultNodeColor: '#61dafb',
            defaultEdgeColor: '#666',
            defaultEdgeThickness: 1.5, // Reduced default edge thickness
            minCameraRatio: 0.1,
        maxCameraRatio: 10,
        // Always enable edge label rendering - we control visibility through label text content
        renderEdgeLabels: true,
        edgeLabelFont: 'Arial',
        edgeLabelSize: 11,
        edgeLabelWeight: 'bold',
        edgeLabelColor: { attribute: 'color', defaultValue: '#fff' },
        defaultEdgeType: 'arrow', // Use arrow as default to show direction
        // Use edge programs for better rendering (following Sigma.js v3 pattern)
        edgeProgramClasses: {
          'arrow': EdgeArrowProgram,
          'line': EdgeRectangleProgram,
        },
        // Edge reducer for flowing animation effect on highlighted edges and blur effect
        edgeReducer: (edge, attrs) => {
          const highlighted = attrs.highlighted || false;
          const connected = attrs.connected || false; // Edge connected to selected node
          
          // Blur effect: reduce opacity and size for edges not connected to selected node (more dramatic)
          let opacity = connected ? 1.0 : 0.1; // Connected edges full opacity, others heavily blurred
          let size = attrs.size;
          if (!connected && !highlighted) {
            // Make blurred edges thinner
            size = attrs.originalSize ? attrs.originalSize * 0.5 : attrs.size * 0.5; // Reduce size by 50%
          }
          
          if (highlighted) {
            // Create flowing effect using the original edge color
            // Use a gradient-like effect that flows along the edge
            const flowOffset = (attrs.flowOffset || 0) % 1;
            // Use original color if available, otherwise use current color
            const baseColor = attrs.originalColor || attrs.color || '#666';
            
            // Create a pulsing/brightness effect that flows
            const brightness = 0.7 + 0.3 * Math.sin(flowOffset * Math.PI * 2);
            
            // Parse color (handle both hex and rgb formats)
            let r, g, b;
            if (baseColor.startsWith('#')) {
              r = parseInt(baseColor.slice(1, 3), 16);
              g = parseInt(baseColor.slice(3, 5), 16);
              b = parseInt(baseColor.slice(5, 7), 16);
            } else {
              // Fallback for other color formats
              r = 102; g = 102; b = 102; // Default gray
            }
            
            const newR = Math.min(255, Math.floor(r * brightness));
            const newG = Math.min(255, Math.floor(g * brightness));
            const newB = Math.min(255, Math.floor(b * brightness));
            
            const animatedColor = `#${newR.toString(16).padStart(2, '0')}${newG.toString(16).padStart(2, '0')}${newB.toString(16).padStart(2, '0')}`;
            
            return {
              ...attrs,
              color: animatedColor,
              size: 3, // Thicker when highlighted but not too thick
              opacity: 1.0 // Highlighted edges always full opacity
            };
          }
          
          return {
            ...attrs,
            opacity: opacity,
            size: size
          };
        },
        // Node reducer for visual feedback when dragging and blur effect
        nodeReducer: (node, attrs) => {
          const highlighted = attrs.highlighted || false;
          const fixed = attrs.fixed || false;
          const selected = attrs.selected || false;
          
          // Determine border color - blue when dragging, orange for fixed nodes
          let borderColor = undefined;
          if (highlighted) {
            borderColor = '#61dafb'; // Blue when dragging
          } else if (fixed) {
            borderColor = '#ff9900'; // Orange for fixed nodes (after dragging)
          }
          
          // Blur effect: reduce opacity and size for non-selected nodes (more dramatic)
          let opacity = selected ? 1.0 : 0.15; // Selected nodes full opacity, others heavily blurred
          let size = attrs.size;
          if (!selected && !highlighted) {
            // Make blurred nodes smaller and more transparent
            size = attrs.size * 0.7; // Reduce size by 30%
          }
          
          return {
            ...attrs,
            size: highlighted ? attrs.size * 1.2 : size,
            borderColor: borderColor,
            borderSize: (highlighted || fixed) ? 2 : 0,
            opacity: opacity
          };
        },
      });

      sigmaRef.current = sigma;
      
      // Sigma.js v3's built-in edge label rendering is enabled via renderEdgeLabels: true
      // No custom canvas overlay needed
      
      // ===== DRAG NODE FEATURE =====
      let draggedNode = null;
      
      // On mouse down on a node - enable drag mode
      sigma.on('downNode', (e) => {
        draggedNode = e.node;
        // Mark node as highlighted for visual feedback
        graph.setNodeAttribute(draggedNode, 'highlighted', true);
        
        // Always use fixed mode - lock the node when dragging
        graph.setNodeAttribute(draggedNode, 'fixed', true);
        
        // Stop the layout when dragging starts to prevent other nodes from moving
        if (layoutRef.current && layoutRef.current.isRunning()) {
          layoutRef.current.stop();
        }
        
        sigma.refresh();
      });
      
      // On mouse move, if drag mode is enabled, change position of draggedNode
      const mouseCaptor = sigma.getMouseCaptor();
      mouseCaptor.on('mousemovebody', (e) => {
        if (!draggedNode) return;
        
        // Get new position of node
        const pos = sigma.viewportToGraph(e);
        graph.setNodeAttribute(draggedNode, 'x', pos.x);
        graph.setNodeAttribute(draggedNode, 'y', pos.y);
        
        // Prevent sigma to move camera
        e.preventSigmaDefault();
        if (e.original) {
          e.original.preventDefault();
          e.original.stopPropagation();
        }
      });
      
      // On mouse up, reset the dragging mode
      mouseCaptor.on('mouseup', () => {
        if (draggedNode) {
          // Remove highlighted attribute
          graph.removeNodeAttribute(draggedNode, 'highlighted');
          
          // Keep the fixed attribute (node stays locked after dragging)
          // Layout will respect this and not move the node
          
          // Restart the layout if it was running before (only for force-based layouts)
          if (layoutRef.current && (networkStyle === 'force' || networkStyle === 'social' || networkStyle === 'random')) {
            if (!layoutRef.current.isRunning()) {
              layoutRef.current.start();
            }
          }
          
          sigma.refresh();
        }
        draggedNode = null;
      });
      // ===== END DRAG NODE FEATURE =====
      
      // Handle node clicks to show properties and highlight neighbor edges
      sigma.on('clickNode', ({ node, event }) => {
        const nodeId = String(node);
        const originalNode = nodeDataMap.get(nodeId);
        
        // First, clear previous selections and highlights
        // Clear all node selections (blur effect)
        graph.forEachNode((n) => {
          graph.removeNodeAttribute(n, 'selected');
        });
        
        // Clear all edge connections (blur effect)
        graph.forEachEdge((e) => {
          graph.removeEdgeAttribute(e, 'connected');
        });
        
        // Clear previous edge highlights
        const previousHighlighted = new Set(highlightedEdgesRef.current);
        previousHighlighted.forEach(edgeId => {
          if (graph.hasEdge(edgeId)) {
            // Restore original edge color and size from stored attributes
            const originalColor = graph.getEdgeAttribute(edgeId, 'originalColor');
            const originalSize = graph.getEdgeAttribute(edgeId, 'originalSize');
            if (originalColor) {
              graph.setEdgeAttribute(edgeId, 'color', originalColor);
            }
            if (originalSize !== undefined) {
              graph.setEdgeAttribute(edgeId, 'size', originalSize);
            }
            graph.removeEdgeAttribute(edgeId, 'highlighted');
            graph.removeEdgeAttribute(edgeId, 'flowOffset'); // Remove animation attribute
          }
        });
        highlightedEdgesRef.current.clear();
        // Stop animation if no edges are highlighted
        if (animationFrameRef.current) {
          cancelAnimationFrame(animationFrameRef.current);
          animationFrameRef.current = null;
        }
        
        if (originalNode) {
          // Mark selected node (for blur effect)
          graph.setNodeAttribute(nodeId, 'selected', true);
          
              // Get all connected edges and neighbors
              const connectedEdges = [];
              const newHighlightedEdges = new Set();
          
          // Get all edges connected to this node
          graph.edges(nodeId).forEach(edgeId => {
            const edge = graph.getEdgeAttributes(edgeId);
            const sourceId = graph.source(edgeId);
            const targetId = graph.target(edgeId);
            
            // Mark edge as connected (for blur effect)
            graph.setEdgeAttribute(edgeId, 'connected', true);
            
            // Highlight this edge with flowing animation
            graph.setEdgeAttribute(edgeId, 'highlighted', true);
            graph.setEdgeAttribute(edgeId, 'flowOffset', 0); // Initialize flow offset for animation
            graph.setEdgeAttribute(edgeId, 'size', 3); // Make highlighted edges thicker (but still reasonable)
            newHighlightedEdges.add(edgeId);
            
            // Determine neighbor node
            const neighborId = sourceId === nodeId ? targetId : sourceId;
            
            // Mark neighbor node as selected (connected nodes should not be blurred)
            graph.setNodeAttribute(neighborId, 'selected', true);
            
            const neighborNode = nodeDataMap.get(neighborId);
            
            // Find original edge data by matching source and target
            const originalEdge = Array.from(edgeDataMap.values()).find(e => {
              const eSource = String(e.source);
              const eTarget = String(e.target);
              return (eSource === sourceId && eTarget === targetId) ||
                     (eSource === targetId && eTarget === sourceId);
            });
            
            if (neighborNode) {
              // Get neighbor display name
              let neighborName = neighborNode.label || neighborId;
              if (neighborNode.properties && neighborNode.properties.name) {
                neighborName = neighborNode.properties.name;
              }
              
              connectedEdges.push({
                edgeId: edgeId,
                neighborId: neighborId,
                neighborName: neighborName,
                neighborLabel: neighborNode.label,
                edgeLabel: originalEdge?.label || edge.label || 'edge',
                edgeProperties: originalEdge?.properties || {},
                direction: sourceId === nodeId ? 'outgoing' : 'incoming'
              });
            }
          });
          
          // Update highlighted edges ref
          highlightedEdgesRef.current = newHighlightedEdges;
          
          // Start animation loop for flowing effect
          if (!animationFrameRef.current) {
            const animate = () => {
              if (highlightedEdgesRef.current.size > 0 && sigmaRef.current) {
                animationTimeRef.current += 0.02; // Animation speed
                
                // Update flow offset for each highlighted edge
                highlightedEdgesRef.current.forEach(edgeId => {
                  if (graph.hasEdge(edgeId)) {
                    // Flow in the direction of the edge (source to target)
                    const flowOffset = (animationTimeRef.current) % 1;
                    graph.setEdgeAttribute(edgeId, 'flowOffset', flowOffset);
                  }
                });
                
                sigmaRef.current.refresh();
                animationFrameRef.current = requestAnimationFrame(animate);
              } else {
                animationFrameRef.current = null;
              }
            };
            animationFrameRef.current = requestAnimationFrame(animate);
          }
          
          // Refresh to show highlighted edges
          sigma.refresh();
          
          // Only calculate new position if panel has not been manually dragged
          // If panel has been dragged, keep the current dragged position
          if (!panelHasBeenDraggedRef.current) {
            // Panel is being opened for the first time - position in right bottom corner
            const rect = container.getBoundingClientRect();
            
            // Panel dimensions (approximate)
            const panelWidth = 500;
            const panelHeight = 400;
            const padding = 20; // Padding from viewport edges
            
            // Position in right bottom corner
            // X: right edge minus half panel width (accounting for transform: translate(-50%, -50%))
            const finalX = rect.width - panelWidth / 2 - padding;
            // Y: bottom edge minus half panel height (accounting for transform: translate(-50%, -50%))
            const finalY = rect.height - panelHeight / 2 - padding;
            
            setPropertiesPosition({ x: finalX, y: finalY });
          }
          // If panel is already open, keep the current position (don't update propertiesPosition)
          
          setSelectedNode(nodeId);
          setNodeProperties(originalNode);
          setNeighborEdges(connectedEdges);
        }
      });
      
      // Handle click on stage (background) to close properties and clear edge highlights
      sigma.on('clickStage', () => {
        // Clear all node selections (blur effect)
        graph.forEachNode((n) => {
          graph.removeNodeAttribute(n, 'selected');
        });
        
        // Clear all edge connections (blur effect)
        graph.forEachEdge((e) => {
          graph.removeEdgeAttribute(e, 'connected');
        });
        
        // Clear edge highlights
        const currentHighlighted = new Set(highlightedEdgesRef.current);
        currentHighlighted.forEach(edgeId => {
          if (graph.hasEdge(edgeId)) {
            // Restore original edge color and size from stored attributes
            const originalColor = graph.getEdgeAttribute(edgeId, 'originalColor');
            const originalSize = graph.getEdgeAttribute(edgeId, 'originalSize');
            if (originalColor) {
              graph.setEdgeAttribute(edgeId, 'color', originalColor);
            }
            if (originalSize !== undefined) {
              graph.setEdgeAttribute(edgeId, 'size', originalSize);
            }
            graph.removeEdgeAttribute(edgeId, 'highlighted');
            graph.removeEdgeAttribute(edgeId, 'flowOffset'); // Remove animation attribute
          }
        });
        highlightedEdgesRef.current.clear();
        // Stop animation if no edges are highlighted
        if (animationFrameRef.current) {
          cancelAnimationFrame(animationFrameRef.current);
          animationFrameRef.current = null;
        }
        sigma.refresh();
        
        setSelectedNode(null);
        setNodeProperties(null);
        setNeighborEdges([]);
        panelHasBeenDraggedRef.current = false; // Reset drag flag when closing
      });
      
    } catch (error) {
      console.error('Error initializing Sigma:', error);
      return;
    }

    // Apply network style layout
    applyNetworkLayout(graph, networkStyle, graphData);
    
    // Create the spring layout and start it (only for force-based layouts)
    // Respect drag lock mode: 'fixed' and 'pinned' lock nodes, 'none' allows free movement
    if (networkStyle === 'force' || networkStyle === 'social' || networkStyle === 'random') {
      const layout = new ForceSupervisor(graph, {
        // Fix nodes that have the fixed attribute (nodes that were dragged)
        isNodeFixed: (_, attr) => {
          return attr.fixed === true;
        }
      });
      layout.start();
      layoutRef.current = layout;
    } else {
      // For fixed layouts (star, hierarchy, ring), no continuous layout needed
      layoutRef.current = null;
    }
    
        return () => {
          // Cleanup: stop animation
          if (animationFrameRef.current) {
            cancelAnimationFrame(animationFrameRef.current);
            animationFrameRef.current = null;
          }
          // Cleanup: stop layout and kill Sigma instance
          if (layoutRef.current && layoutRef.current.isRunning()) {
            layoutRef.current.stop();
          }
          // Remove any custom canvas elements that might have been created
          if (container) {
            const customCanvas = container.querySelector('.edge-labels-canvas');
            if (customCanvas) {
              customCanvas.remove();
            }
          }
          if (sigmaRef.current) {
            sigmaRef.current.kill();
            sigmaRef.current = null;
          }
        };
  }, [graphData, showNodeLabels, showRelationshipLabels, networkStyle]);

  const getColorForLabel = (label) => {
    const colors = {
      person: '#61dafb',
      company: '#ff6b6b',
      location: '#4ecdc4',
      university: '#95e1d3',
      default: '#a8a8a8'
    };
    return colors[label] || colors.default;
  };

  const getColorForEdgeLabel = (label) => {
    const colors = {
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
    return colors[label] || colors.default;
  };

  // Update node labels dynamically based on showNodeLabels setting
  useEffect(() => {
    if (sigmaRef.current && graphRef.current && nodeDataMapRef.current) {
      const graph = graphRef.current;
      const nodeDataMap = nodeDataMapRef.current;
      
      // Update node labels based on showNodeLabels setting
      graph.forEachNode((nodeId) => {
        const originalNode = nodeDataMap.get(nodeId);
        
        if (originalNode) {
          let displayLabel = '';
          if (showNodeLabels) {
            displayLabel = originalNode.label || 'node';
            if (originalNode.properties && originalNode.properties.name) {
              displayLabel = originalNode.properties.name;
            }
          }
          graph.setNodeAttribute(nodeId, 'label', displayLabel);
        }
      });
      
      sigmaRef.current.refresh();
    }
  }, [showNodeLabels]);

  // Update edge labels dynamically based on showRelationshipLabels setting
  useEffect(() => {
    if (sigmaRef.current && graphRef.current && edgeDataMapRef.current) {
      const graph = graphRef.current;
      const edgeDataMap = edgeDataMapRef.current;
      
      // Update edge labels based on showRelationshipLabels setting
      graph.forEachEdge((edgeId) => {
        const originalEdge = edgeDataMap.get(edgeId);
        
        if (originalEdge) {
          // Get the edge label from the original edge data
          // The originalEdge should have a 'label' property from the API response
          let edgeLabelText = '';
          if (showRelationshipLabels) {
            // Use the label from the original edge data
            edgeLabelText = originalEdge.label || 'edge';
          }
          // Update the edge label attribute in the graph
          graph.setEdgeAttribute(edgeId, 'label', edgeLabelText);
        } else {
          // Fallback: if original edge not found, try to get label from graph attributes
          const currentLabel = graph.getEdgeAttribute(edgeId, 'label');
          if (currentLabel && !showRelationshipLabels) {
            // Clear label if visibility is off
            graph.setEdgeAttribute(edgeId, 'label', '');
          } else if (!currentLabel && showRelationshipLabels) {
            // Set default label if visibility is on but no label exists
            graph.setEdgeAttribute(edgeId, 'label', 'edge');
          }
        }
      });
      
      sigmaRef.current.refresh();
    }
  }, [showRelationshipLabels]);

  // Function to clear edge highlights
  const clearEdgeHighlights = () => {
    if (graphRef.current) {
      const graph = graphRef.current;
      const currentHighlighted = new Set(highlightedEdgesRef.current);
      currentHighlighted.forEach(edgeId => {
        if (graph.hasEdge(edgeId)) {
          // Restore original edge color and size from stored attributes
          const originalColor = graph.getEdgeAttribute(edgeId, 'originalColor');
          const originalSize = graph.getEdgeAttribute(edgeId, 'originalSize');
          if (originalColor) {
            graph.setEdgeAttribute(edgeId, 'color', originalColor);
          }
          if (originalSize !== undefined) {
            graph.setEdgeAttribute(edgeId, 'size', originalSize);
          }
          graph.removeEdgeAttribute(edgeId, 'highlighted');
        }
      });
      highlightedEdgesRef.current.clear();
      if (sigmaRef.current) {
        sigmaRef.current.refresh();
      }
    }
  };

  // Handle click outside to close properties panel and clear edge highlights
  useEffect(() => {
    const handleClickOutside = (event) => {
      // Don't close if clicking inside the properties panel or if dragging
      const propertiesPanel = document.querySelector('.node-properties-panel');
      if (propertiesPanel && propertiesPanel.contains(event.target)) {
        return;
      }
      
      if (selectedNode && containerRef.current && !containerRef.current.contains(event.target) && !isDraggingPanel) {
        // Clear all node selections (blur effect)
        if (graphRef.current) {
          const graph = graphRef.current;
          graph.forEachNode((n) => {
            graph.removeNodeAttribute(n, 'selected');
          });
          
          // Clear all edge connections (blur effect)
          graph.forEachEdge((e) => {
            graph.removeEdgeAttribute(e, 'connected');
          });
          
          if (sigmaRef.current) {
            sigmaRef.current.refresh();
          }
        }
        
        clearEdgeHighlights();
        setSelectedNode(null);
        setNodeProperties(null);
        setNeighborEdges([]);
        panelHasBeenDraggedRef.current = false; // Reset drag flag when closing
      }
    };

    if (selectedNode) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => {
        document.removeEventListener('mousedown', handleClickOutside);
      };
    }
  }, [selectedNode, isDraggingPanel]);

      return (
        <div className="graph-visualization">
          {/* Gear Icon Button */}
          <button 
            className="gear-icon-button"
            onClick={() => setShowLabelControls(!showLabelControls)}
            title="Label Settings"
          >
        <svg 
          width="20" 
          height="20" 
          viewBox="0 0 24 24" 
          fill="none" 
          stroke="currentColor" 
          strokeWidth="2" 
          strokeLinecap="round" 
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="3"></circle>
          <path d="M12 1v6m0 6v6M5.64 5.64l4.24 4.24m4.24 4.24l4.24 4.24M1 12h6m6 0h6M5.64 18.36l4.24-4.24m4.24-4.24l4.24-4.24"></path>
        </svg>
      </button>
      
      {/* Label Visibility Controls */}
      {showLabelControls && (
        <div className="label-controls">
          <div className="controls-header">
            <h4>Graph Settings</h4>
            <button 
              className="close-controls-button"
              onClick={() => setShowLabelControls(false)}
              title="Close"
            >
              ×
            </button>
          </div>
          
          <div className="control-section">
            <h5 className="section-subtitle">Display Settings</h5>
            <div className="control-item">
              <label>
                <input
                  type="checkbox"
                  checked={showPropertiesPanel}
                  onChange={(e) => setShowPropertiesPanel(e.target.checked)}
                />
                <span>Connected Data</span>
              </label>
            </div>
            <div className="control-item">
              <label>
                <input
                  type="checkbox"
                  checked={showNodeLabels}
                  onChange={(e) => setShowNodeLabels(e.target.checked)}
                />
                <span>Node Name</span>
              </label>
            </div>
            <div className="control-item">
              <label>
                <input
                  type="checkbox"
                  checked={showRelationshipLabels}
                  onChange={(e) => setShowRelationshipLabels(e.target.checked)}
                />
                <span>Relationship Name</span>
              </label>
            </div>
          </div>
          
          <div className="control-section">
            <h5 className="section-subtitle">Network Style</h5>
            <div className="radio-group">
              <label className="radio-option">
                <input
                  type="radio"
                  name="networkStyle"
                  value="force"
                  checked={networkStyle === 'force'}
                  onChange={(e) => setNetworkStyle(e.target.value)}
                />
                <span>Force-Directed</span>
              </label>
              <label className="radio-option">
                <input
                  type="radio"
                  name="networkStyle"
                  value="star"
                  checked={networkStyle === 'star'}
                  onChange={(e) => setNetworkStyle(e.target.value)}
                />
                <span>Star Network</span>
              </label>
              <label className="radio-option">
                <input
                  type="radio"
                  name="networkStyle"
                  value="hierarchy"
                  checked={networkStyle === 'hierarchy'}
                  onChange={(e) => setNetworkStyle(e.target.value)}
                />
                <span>Hierarchical</span>
              </label>
              <label className="radio-option">
                <input
                  type="radio"
                  name="networkStyle"
                  value="ring"
                  checked={networkStyle === 'ring'}
                  onChange={(e) => setNetworkStyle(e.target.value)}
                />
                <span>Ring Network</span>
              </label>
              <label className="radio-option">
                <input
                  type="radio"
                  name="networkStyle"
                  value="social"
                  checked={networkStyle === 'social'}
                  onChange={(e) => setNetworkStyle(e.target.value)}
                />
                <span>Social (Clustered)</span>
              </label>
              <label className="radio-option">
                <input
                  type="radio"
                  name="networkStyle"
                  value="random"
                  checked={networkStyle === 'random'}
                  onChange={(e) => setNetworkStyle(e.target.value)}
                />
                <span>Random</span>
              </label>
            </div>
          </div>
        </div>
      )}
      
      {loading && (
        <div className="loading-overlay">
          <div className="spinner"></div>
          <p>Loading graph data...</p>
        </div>
      )}
      <div ref={containerRef} className="sigma-container" />
      {(!graphData || !graphData.nodes || graphData.nodes.length === 0) && !loading && (
        <div className="empty-state">
          <p>No graph data available. Click "Initialize Sample Data" to get started.</p>
        </div>
      )}
      {selectedNode && nodeProperties && showPropertiesPanel && (
        <div 
          className="node-properties-panel"
          style={{
            left: `${propertiesPosition.x}px`,
            top: `${propertiesPosition.y}px`,
          }}
        >
          <div 
            className="node-properties-header"
            onMouseDown={(e) => {
              // Only start drag if clicking on the header (not on buttons)
              if (e.target.tagName !== 'BUTTON' && e.target.tagName !== 'H3') {
                e.preventDefault();
                e.stopPropagation();
                setIsDraggingPanel(true);
                panelHasBeenDraggedRef.current = true; // Mark that panel has been manually positioned
                const panelRect = e.currentTarget.closest('.node-properties-panel').getBoundingClientRect();
                setDragOffset({
                  x: e.clientX - panelRect.left,
                  y: e.clientY - panelRect.top
                });
              }
            }}
            style={{ cursor: 'move' }}
          >
            <h3>{nodeProperties.label || 'Node'}</h3>
            <button 
              className="close-button"
              onClick={() => {
                clearEdgeHighlights();
                setSelectedNode(null);
                setNodeProperties(null);
                setNeighborEdges([]);
                panelHasBeenDraggedRef.current = false; // Reset drag flag when closing
              }}
            >
              ×
            </button>
          </div>
          <div className="node-properties-content">
            <div className="property-section">
              <div className="table-container">
                <table className="properties-table">
                <thead>
                  <tr>
                    <th className="table-header">ID</th>
                    {nodeProperties.properties && Object.keys(nodeProperties.properties).map((key) => (
                      <th key={key} className="table-header">{key}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="property-value">{nodeProperties.id}</td>
                    {nodeProperties.properties && Object.values(nodeProperties.properties).map((value, index) => (
                      <td key={index} className="property-value">{String(value)}</td>
                    ))}
                  </tr>
                </tbody>
              </table>
              </div>
            </div>
            
            {neighborEdges.length > 0 && (
              <div className="property-section">
                <h4 className="section-title">Connected Neighbors ({neighborEdges.length})</h4>
                <div className="neighbors-scroll-container">
                  {neighborEdges.map((edgeInfo, index) => (
                    <div 
                      key={index} 
                      className={`neighbor-item ${edgeInfo.direction === 'outgoing' ? 'outgoing-item' : 'incoming-item'}`}
                    >
                      {/* Relationship label with inline arrow */}
                      <div className="edge-info">
                        <h5 className={`edge-label-title ${edgeInfo.direction === 'outgoing' ? 'outgoing-label' : 'incoming-label'}`}>
                          {edgeInfo.direction === 'outgoing' ? (
                            <span className="inline-arrow outgoing-arrow">→</span>
                          ) : (
                            <span className="inline-arrow incoming-arrow">←</span>
                          )}
                          {edgeInfo.edgeLabel}
                        </h5>
                      </div>
                      
                      {/* Entity name and label */}
                      <div className="neighbor-header">
                        <span className="neighbor-name">{edgeInfo.neighborName}</span>
                        <span className="neighbor-label">({edgeInfo.neighborLabel})</span>
                      </div>
                      
                      {/* Edge properties */}
                      {Object.entries(edgeInfo.edgeProperties).length > 0 && (
                        <div className="edge-properties">
                          {Object.entries(edgeInfo.edgeProperties).map(([key, value]) => (
                            <span key={key} className="edge-property">
                              {key}: {String(value)}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      
      {/* Mouse move handler for dragging panel */}
      {isDraggingPanel && (
        <div
          onMouseMove={(e) => {
            if (isDraggingPanel) {
              e.preventDefault();
              // Use requestAnimationFrame for smooth dragging
              requestAnimationFrame(() => {
                // Get actual panel dimensions from DOM
                const panelElement = document.querySelector('.node-properties-panel');
                const panelWidth = panelElement ? panelElement.offsetWidth : 500;
                const panelHeight = panelElement ? panelElement.offsetHeight : 400;
                
                // Calculate position accounting for transform: translate(-50%, -50%)
                // The position is the center point, so we need to account for half the panel size
                const halfWidth = panelWidth / 2;
                const halfHeight = panelHeight / 2;
                
                // Use viewport coordinates (not container-relative)
                // dragOffset is relative to the panel's top-left, but we position by center
                const newX = e.clientX - dragOffset.x + halfWidth;
                const newY = e.clientY - dragOffset.y + halfHeight;
                
                // Allow dragging anywhere in the visible window with minimal padding
                const padding = 10;
                const minX = halfWidth + padding;
                const maxX = window.innerWidth - halfWidth - padding;
                const minY = halfHeight + padding;
                const maxY = window.innerHeight - halfHeight - padding;
                
                // Clamp to viewport bounds (center point)
                const clampedX = Math.max(minX, Math.min(newX, maxX));
                const clampedY = Math.max(minY, Math.min(newY, maxY));
                
                // Convert to container-relative coordinates for positioning
                const containerRect = containerRef.current?.getBoundingClientRect();
                if (containerRect) {
                  setPropertiesPosition({ 
                    x: clampedX - containerRect.left, 
                    y: clampedY - containerRect.top 
                  });
                } else {
                  // Fallback: use viewport coordinates directly
                  setPropertiesPosition({ x: clampedX, y: clampedY });
                }
              });
            }
          }}
          onMouseUp={() => {
            setIsDraggingPanel(false);
          }}
          onMouseLeave={() => {
            setIsDraggingPanel(false);
          }}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 1000,
            cursor: 'move',
            pointerEvents: 'auto'
          }}
        />
      )}
    </div>
  );
};

export default GraphVisualization;

