/**
 * Main Application Component
 * Enterprise-Grade Graph Database UI
 */

import React from 'react';
import './App.css';
import GraphVisualization from './components/GraphVisualization';
import ControlPanel from './components/ControlPanel';
import { useGraphData } from './hooks/useGraphData';

function App() {
  const {
    graphData,
    loading,
    error,
    message,
    fetchGraphData,
    initializeSampleData,
    createVertex,
    createEdge,
    clearAllData
  } = useGraphData();

  return (
    <div className="App">
      <div className="App-content">
        <ControlPanel
          onRefresh={fetchGraphData}
          onInitialize={initializeSampleData}
          onClear={clearAllData}
          onCreateVertex={createVertex}
          onCreateEdge={createEdge}
          loading={loading}
          message={message}
          error={error}
          graphData={graphData}
        />
        
        <div className="graph-container">
          <GraphVisualization graphData={graphData} loading={loading} />
        </div>
      </div>
    </div>
  );
}

export default App;
