/**
 * Custom hook for managing graph visualization settings
 */

import { useState } from 'react';
import { NETWORK_STYLES } from '../constants/graphConstants';

export const useGraphSettings = () => {
  const [showNodeLabels, setShowNodeLabels] = useState(true);
  const [showRelationshipLabels, setShowRelationshipLabels] = useState(true);
  const [showLabelControls, setShowLabelControls] = useState(false);
  const [networkStyle, setNetworkStyle] = useState(NETWORK_STYLES.STAR);
  const [showPropertiesPanel, setShowPropertiesPanel] = useState(false);

  return {
    // Label visibility
    showNodeLabels,
    setShowNodeLabels,
    showRelationshipLabels,
    setShowRelationshipLabels,
    
    // Controls panel
    showLabelControls,
    setShowLabelControls,
    
    // Network style
    networkStyle,
    setNetworkStyle,
    
    // Properties panel
    showPropertiesPanel,
    setShowPropertiesPanel
  };
};

