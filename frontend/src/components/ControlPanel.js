import React, { useState, useEffect } from 'react';
import graphApiService from '../services/apiService';
import './ControlPanel.css';

const ControlPanel = ({
  onRefresh,
  onInitialize,
  onClear,
  onCreateVertex,
  onCreateEdge,
  loading,
  message,
  error,
  graphData
}) => {
  const [showInfoPanel, setShowInfoPanel] = useState(false); // Toggle info panel visibility
  const [vertexLabels, setVertexLabels] = useState(['person', 'company']); // Default labels
  const [edgeLabels, setEdgeLabels] = useState(['knows', 'works_at']); // Default labels
  const [vertexLabel, setVertexLabel] = useState('person');
  const [vertexName, setVertexName] = useState('');
  const [edgeFrom, setEdgeFrom] = useState('');
  const [edgeTo, setEdgeTo] = useState('');
  const [edgeLabel, setEdgeLabel] = useState('knows');
  const [vertexLabelSearch, setVertexLabelSearch] = useState('');
  const [edgeLabelSearch, setEdgeLabelSearch] = useState('');
  const [showVertexDropdown, setShowVertexDropdown] = useState(false);
  const [showEdgeDropdown, setShowEdgeDropdown] = useState(false);
  const [fromNodeSearch, setFromNodeSearch] = useState('');
  const [toNodeSearch, setToNodeSearch] = useState('');
  const [showFromDropdown, setShowFromDropdown] = useState(false);
  const [showToDropdown, setShowToDropdown] = useState(false);

  // Fetch vertex and edge labels from API
  useEffect(() => {
    const fetchLabels = async () => {
      try {
        // Fetch vertex labels
        const labels = await graphApiService.getVertexLabels();
        if (labels.length > 0) {
          setVertexLabels(labels);
          // Set default if current selection is not in the list
          if (!labels.includes(vertexLabel)) {
            setVertexLabel(labels[0]);
          }
        }
      } catch (err) {
        console.error('Error fetching vertex labels:', err);
      }

      try {
        // Fetch edge labels
        const labels = await graphApiService.getEdgeLabels();
        if (labels.length > 0) {
          setEdgeLabels(labels);
          // Set default if current selection is not in the list
          if (!labels.includes(edgeLabel)) {
            setEdgeLabel(labels[0]);
          }
        }
      } catch (err) {
        console.error('Error fetching edge labels:', err);
      }
    };

    fetchLabels();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Run once on mount - vertexLabel and edgeLabel are intentionally excluded

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest('.searchable-dropdown')) {
        setShowVertexDropdown(false);
        setShowEdgeDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleCreateVertex = (e) => {
    e.preventDefault();
    if (vertexName.trim()) {
      onCreateVertex(vertexLabel, {
        name: vertexName,
        ...(vertexLabel === 'person' ? { age: Math.floor(Math.random() * 30) + 20 } : {})
      });
      setVertexName('');
    }
  };

  const handleCreateEdge = (e) => {
    e.preventDefault();
    if (edgeFrom && edgeTo) {
      onCreateEdge(edgeFrom, edgeLabel, edgeTo);
      setEdgeFrom('');
      setEdgeTo('');
    }
  };

  // Get formatted node list for dropdowns
  const getNodeOptions = () => {
    if (!graphData?.nodes) return [];
    return graphData.nodes.map(node => {
      const nodeId = String(node.id);
      const nodeLabel = node.label || 'unknown';
      const nodeName = node.properties?.name || nodeId.substring(0, 8) + '...';
      return {
        id: nodeId,
        label: nodeLabel,
        name: nodeName,
        displayText: `${nodeName} (${nodeLabel})`
      };
    });
  };

  const nodeOptions = getNodeOptions();

  return (
    <div className="control-panel">
      {/* Logo/Title with Info Icon */}
      <div className="control-panel-header">
        <div className="logo-container">
          <h1 className="db-logo">MyGraph DB</h1>
          <button 
            className="info-icon-button"
            onClick={() => setShowInfoPanel(!showInfoPanel)}
            title="Show Information"
          >
            <svg 
              width="16" 
              height="16" 
              viewBox="0 0 24 24" 
              fill="none" 
              stroke="currentColor" 
              strokeWidth="2" 
              strokeLinecap="round" 
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="10"></circle>
              <line x1="12" y1="16" x2="12" y2="12"></line>
              <line x1="12" y1="8" x2="12.01" y2="8"></line>
            </svg>
          </button>
        </div>
        
        {/* Info Panel - Expandable */}
        {showInfoPanel && (
          <div className="info-panel">
            <div className="info-content">
              <p className="info-title">Graph Database Visualization</p>
                  <div className="info-details">
                    <p><strong>Backend:</strong> JanusGraph, TinkerPop, Cassandra, Scala</p>
                    <p><strong>Frontend:</strong> React.js, Sigma.js</p>
                    <p><strong>Version:</strong> 1.0.0</p>
                  </div>
            </div>
          </div>
        )}
      </div>
      <div className="panel-scrollable">
      <div className="panel-section">
        <h2>Controls</h2>
        <div className="controls-row">
          <button
            className="btn btn-primary"
            onClick={onInitialize}
            disabled={loading}
          >
            Initialize Sample Data
          </button>
          
          <button
            className="btn btn-icon btn-secondary"
            onClick={onRefresh}
            disabled={loading}
            title="Refresh Graph"
          >
            <svg 
              width="18" 
              height="18" 
              viewBox="0 0 24 24" 
              fill="none" 
              stroke="currentColor" 
              strokeWidth="2" 
              strokeLinecap="round" 
              strokeLinejoin="round"
            >
              <polyline points="23 4 23 10 17 10"></polyline>
              <polyline points="1 20 1 14 7 14"></polyline>
              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path>
            </svg>
          </button>
        </div>
        <div className="controls-row" style={{ marginTop: '10px' }}>
          <button
            className="btn btn-danger"
            onClick={() => {
              if (window.confirm('Are you sure you want to clear all graph data? This action cannot be undone.')) {
                onClear();
              }
            }}
            disabled={loading}
            title="Clear All Data"
          >
            Clear All Data
          </button>
        </div>
        <div className="stats-container">
          <div className="stats-heading">Database Overview</div>
          <div className="stats-inline">
            <span className="stat-label">Nodes:</span>
            <span className="stat-value">{graphData?.nodes?.length || 0}</span>
            <span className="stat-separator">|</span>
            <span className="stat-label">Edges:</span>
            <span className="stat-value">{graphData?.edges?.length || 0}</span>
          </div>
        </div>
      </div>

      <div className="panel-section">
        <h3>Create Vertex</h3>
        <form onSubmit={handleCreateVertex}>
          <div className="form-group">
            <label>Label:</label>
            <div className="searchable-dropdown">
              <div 
                className="dropdown-input"
                onClick={() => setShowVertexDropdown(!showVertexDropdown)}
              >
                <input
                  type="text"
                  value={showVertexDropdown ? vertexLabelSearch : (vertexLabels.find(l => l === vertexLabel) ? 
                    (vertexLabel.charAt(0).toUpperCase() + vertexLabel.slice(1).replace(/_/g, ' ')) : '')}
                  onChange={(e) => {
                    setVertexLabelSearch(e.target.value);
                    setShowVertexDropdown(true);
                  }}
                  onFocus={() => setShowVertexDropdown(true)}
                  placeholder="Search or select label..."
                  readOnly={!showVertexDropdown}
                />
                <span className="dropdown-arrow">▼</span>
              </div>
              {showVertexDropdown && (
                <div className="dropdown-options">
                  {vertexLabels
                    .filter(label => 
                      !vertexLabelSearch || 
                      label.toLowerCase().includes(vertexLabelSearch.toLowerCase()) ||
                      label.replace(/_/g, ' ').toLowerCase().includes(vertexLabelSearch.toLowerCase())
                    )
                    .map((label) => (
                      <div
                        key={label}
                        className={`dropdown-option ${vertexLabel === label ? 'selected' : ''}`}
                        onClick={() => {
                          setVertexLabel(label);
                          setVertexLabelSearch('');
                          setShowVertexDropdown(false);
                        }}
                      >
                        {label.charAt(0).toUpperCase() + label.slice(1).replace(/_/g, ' ')}
                      </div>
                    ))}
                  {vertexLabels.filter(label => 
                    !vertexLabelSearch || 
                    label.toLowerCase().includes(vertexLabelSearch.toLowerCase()) ||
                    label.replace(/_/g, ' ').toLowerCase().includes(vertexLabelSearch.toLowerCase())
                  ).length === 0 && (
                    <div className="dropdown-option no-results">No results found</div>
                  )}
                </div>
              )}
            </div>
          </div>
          <div className="form-group">
            <label>Name:</label>
            <input
              type="text"
              value={vertexName}
              onChange={(e) => setVertexName(e.target.value)}
              placeholder="Enter name"
              required
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            Create Vertex
          </button>
        </form>
      </div>

      <div className="panel-section">
        <h3>Create Edge</h3>
        <form onSubmit={handleCreateEdge}>
          <div className="form-group">
            <label>From Node:</label>
            <div className="searchable-dropdown">
              <div 
                className="dropdown-input"
                onClick={() => setShowFromDropdown(!showFromDropdown)}
              >
                <input
                  type="text"
                  value={showFromDropdown ? fromNodeSearch : (nodeOptions.find(n => n.id === edgeFrom)?.displayText || '')}
                  onChange={(e) => {
                    setFromNodeSearch(e.target.value);
                    setShowFromDropdown(true);
                  }}
                  onFocus={() => setShowFromDropdown(true)}
                  placeholder="Search or select source node..."
                  readOnly={!showFromDropdown}
                />
                <span className="dropdown-arrow">▼</span>
              </div>
              {showFromDropdown && (
                <div className="dropdown-options">
                  {nodeOptions
                    .filter(node => 
                      !fromNodeSearch || 
                      node.displayText.toLowerCase().includes(fromNodeSearch.toLowerCase()) ||
                      node.id.toLowerCase().includes(fromNodeSearch.toLowerCase()) ||
                      node.name.toLowerCase().includes(fromNodeSearch.toLowerCase()) ||
                      node.label.toLowerCase().includes(fromNodeSearch.toLowerCase())
                    )
                    .map((node) => (
                      <div
                        key={node.id}
                        className={`dropdown-option ${edgeFrom === node.id ? 'selected' : ''}`}
                        onClick={() => {
                          setEdgeFrom(node.id);
                          setFromNodeSearch('');
                          setShowFromDropdown(false);
                        }}
                      >
                        {node.displayText}
                      </div>
                    ))}
                  {nodeOptions.filter(node => 
                    !fromNodeSearch || 
                    node.displayText.toLowerCase().includes(fromNodeSearch.toLowerCase()) ||
                    node.id.toLowerCase().includes(fromNodeSearch.toLowerCase()) ||
                    node.name.toLowerCase().includes(fromNodeSearch.toLowerCase()) ||
                    node.label.toLowerCase().includes(fromNodeSearch.toLowerCase())
                  ).length === 0 && (
                    <div className="dropdown-option no-results">No results found</div>
                  )}
                </div>
              )}
            </div>
          </div>
          <div className="form-group">
            <label>To Node:</label>
            <div className="searchable-dropdown">
              <div 
                className="dropdown-input"
                onClick={() => setShowToDropdown(!showToDropdown)}
              >
                <input
                  type="text"
                  value={showToDropdown ? toNodeSearch : (nodeOptions.find(n => n.id === edgeTo)?.displayText || '')}
                  onChange={(e) => {
                    setToNodeSearch(e.target.value);
                    setShowToDropdown(true);
                  }}
                  onFocus={() => setShowToDropdown(true)}
                  placeholder="Search or select target node..."
                  readOnly={!showToDropdown}
                />
                <span className="dropdown-arrow">▼</span>
              </div>
              {showToDropdown && (
                <div className="dropdown-options">
                  {nodeOptions
                    .filter(node => 
                      !toNodeSearch || 
                      node.displayText.toLowerCase().includes(toNodeSearch.toLowerCase()) ||
                      node.id.toLowerCase().includes(toNodeSearch.toLowerCase()) ||
                      node.name.toLowerCase().includes(toNodeSearch.toLowerCase()) ||
                      node.label.toLowerCase().includes(toNodeSearch.toLowerCase())
                    )
                    .map((node) => (
                      <div
                        key={node.id}
                        className={`dropdown-option ${edgeTo === node.id ? 'selected' : ''}`}
                        onClick={() => {
                          setEdgeTo(node.id);
                          setToNodeSearch('');
                          setShowToDropdown(false);
                        }}
                      >
                        {node.displayText}
                      </div>
                    ))}
                  {nodeOptions.filter(node => 
                    !toNodeSearch || 
                    node.displayText.toLowerCase().includes(toNodeSearch.toLowerCase()) ||
                    node.id.toLowerCase().includes(toNodeSearch.toLowerCase()) ||
                    node.name.toLowerCase().includes(toNodeSearch.toLowerCase()) ||
                    node.label.toLowerCase().includes(toNodeSearch.toLowerCase())
                  ).length === 0 && (
                    <div className="dropdown-option no-results">No results found</div>
                  )}
                </div>
              )}
            </div>
          </div>
          <div className="form-group">
            <label>Edge Label:</label>
            <div className="searchable-dropdown">
              <div 
                className="dropdown-input"
                onClick={() => setShowEdgeDropdown(!showEdgeDropdown)}
              >
                <input
                  type="text"
                  value={edgeLabelSearch || (edgeLabels.find(l => l === edgeLabel) ? 
                    (edgeLabel.charAt(0).toUpperCase() + edgeLabel.slice(1).replace(/_/g, ' ')) : '')}
                  onChange={(e) => {
                    setEdgeLabelSearch(e.target.value);
                    setShowEdgeDropdown(true);
                  }}
                  onFocus={() => setShowEdgeDropdown(true)}
                  placeholder="Search or select label..."
                  readOnly={!showEdgeDropdown}
                />
                <span className="dropdown-arrow">▼</span>
              </div>
              {showEdgeDropdown && (
                <div className="dropdown-options">
                  {edgeLabels
                    .filter(label => 
                      label.toLowerCase().includes(edgeLabelSearch.toLowerCase()) ||
                      label.replace(/_/g, ' ').toLowerCase().includes(edgeLabelSearch.toLowerCase())
                    )
                    .map((label) => (
                      <div
                        key={label}
                        className={`dropdown-option ${edgeLabel === label ? 'selected' : ''}`}
                        onClick={() => {
                          setEdgeLabel(label);
                          setEdgeLabelSearch('');
                          setShowEdgeDropdown(false);
                        }}
                      >
                        {label.charAt(0).toUpperCase() + label.slice(1).replace(/_/g, ' ')}
                      </div>
                    ))}
                  {edgeLabels.filter(label => 
                    label.toLowerCase().includes(edgeLabelSearch.toLowerCase()) ||
                    label.replace(/_/g, ' ').toLowerCase().includes(edgeLabelSearch.toLowerCase())
                  ).length === 0 && (
                    <div className="dropdown-option no-results">No results found</div>
                  )}
                </div>
              )}
            </div>
          </div>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            Create Edge
          </button>
        </form>
      </div>

      {message && (
        <div className="message message-success">
          {message}
        </div>
      )}

      {error && (
        <div className="panel-section">
          <div className="message message-error">
            <strong>Error:</strong> {error}
            <button 
              className="btn-clear-error"
              onClick={() => window.location.reload()}
              style={{
                marginTop: '10px',
                padding: '5px 10px',
                fontSize: '0.9rem',
                background: 'rgba(255,255,255,0.1)',
                color: '#fff',
                border: '1px solid rgba(255,255,255,0.2)',
                borderRadius: '3px',
                cursor: 'pointer'
              }}
            >
              Reload Page
            </button>
          </div>
        </div>
      )}
      </div>
    </div>
  );
};

export default ControlPanel;

