/**
 * Properties Panel Component
 * Displays node properties and connected neighbors
 */

import React from 'react';
import './PropertiesPanel.css';

const PropertiesPanel = ({
  nodeProperties,
  neighborEdges,
  propertiesPosition,
  isDraggingPanel,
  onClose,
  onStartDrag,
  onMouseMove,
  onMouseUp,
  onMouseLeave
}) => {
  if (!nodeProperties) return null;

  return (
    <>
      <div 
        className="node-properties-panel"
        style={{
          left: `${propertiesPosition.x}px`,
          top: `${propertiesPosition.y}px`,
        }}
      >
        <div 
          className="node-properties-header"
          onMouseDown={onStartDrag}
          style={{ cursor: 'move' }}
        >
          <h3>{nodeProperties.label || 'Node'}</h3>
          <button 
            className="close-button"
            onClick={onClose}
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
                    
                    <div className="neighbor-header">
                      <span className="neighbor-name">{edgeInfo.neighborName}</span>
                      <span className="neighbor-label">({edgeInfo.neighborLabel})</span>
                    </div>
                    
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
      
      {/* Mouse move handler for dragging panel */}
      {isDraggingPanel && (
        <div
          onMouseMove={onMouseMove}
          onMouseUp={onMouseUp}
          onMouseLeave={onMouseLeave}
          className="panel-drag-overlay"
        />
      )}
    </>
  );
};

export default PropertiesPanel;

