/**
 * Settings Panel Component
 * Displays graph visualization settings (labels, network style, etc.)
 */

import React from 'react';
import { NETWORK_STYLES, NETWORK_STYLE_LABELS } from '../../constants/graphConstants';
import './SettingsPanel.css';

const SettingsPanel = ({
  showLabelControls,
  onClose,
  showNodeLabels,
  setShowNodeLabels,
  showRelationshipLabels,
  setShowRelationshipLabels,
  showPropertiesPanel,
  setShowPropertiesPanel,
  networkStyle,
  setNetworkStyle
}) => {
  if (!showLabelControls) return null;

  return (
    <div className="label-controls">
      <div className="controls-header">
        <h4>GRAPH SETTINGS</h4>
        <button 
          className="close-controls-button"
          onClick={onClose}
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
          {Object.values(NETWORK_STYLES).map(style => (
            <label key={style} className="radio-option">
              <input
                type="radio"
                name="networkStyle"
                value={style}
                checked={networkStyle === style}
                onChange={(e) => setNetworkStyle(e.target.value)}
              />
              <span>{NETWORK_STYLE_LABELS[style]}</span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );
};

export default SettingsPanel;

