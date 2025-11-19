
import React, { useState, useEffect } from 'react';
import Canvas from './components/Canvas';
import Controls from './components/Controls';
import HUD from './components/HUD';
import { DEFAULT_CONFIG } from './constants';
import { SimulationConfig, GameMode, Stats, ToolType } from './types';
import { audioService } from './services/audioService';

const App: React.FC = () => {
  const [config, setConfig] = useState<SimulationConfig>(DEFAULT_CONFIG);
  const [mode, setMode] = useState<GameMode>(GameMode.FREEFORM);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isControlsOpen, setIsControlsOpen] = useState(false);
  const [tool, setTool] = useState<ToolType>(ToolType.CURSOR);
  const [stats, setStats] = useState<Stats>({ ballCount: 0, totalEnergy: 0, fps: 60 });
  const [uiVisible, setUiVisible] = useState(true);
  
  const [resetKey, setResetKey] = useState(0);

  const handleReset = () => {
    setResetKey(prev => prev + 1);
  };

  // --- Audio Sync Effects ---
  
  // Sync Sound Enabled/Mute
  useEffect(() => {
    if (config.enableSound) {
        audioService.setMute(false);
        // Initialize audio context on first user interaction if needed
        audioService.initialize().catch(e => console.error("Audio init failed", e));
    } else {
        audioService.setMute(true);
    }
  }, [config.enableSound]);

  // Sync Music Enabled
  useEffect(() => {
    audioService.toggleMusic(config.musicEnabled);
  }, [config.musicEnabled]);

  const handleModeChange = (newMode: GameMode) => {
    setMode(newMode);
    handleReset();
    
    // Zen Mode automations
    if (newMode === GameMode.ZEN) {
        setConfig(prev => ({ 
            ...prev, 
            musicEnabled: true, 
            enableSound: true,
            showGrid: false
        }));
        // Note: Effects will handle the actual audio toggling
    }
  };

  return (
    <div className="relative w-full h-screen bg-cat-base text-cat-text overflow-hidden font-sans">
      
      <Canvas 
        key={resetKey}
        config={config} 
        mode={mode} 
        isPlaying={isPlaying}
        tool={tool}
        onStatsUpdate={setStats}
      />

      {uiVisible && (
          <Controls 
            config={config} 
            setConfig={setConfig} 
            onClear={handleReset}
            isOpen={isControlsOpen}
            setIsOpen={setIsControlsOpen}
          />
      )}

      <HUD 
        mode={mode} 
        setMode={handleModeChange}
        stats={stats}
        isPlaying={isPlaying}
        setIsPlaying={setIsPlaying}
        tool={tool}
        setTool={setTool}
        isVisible={uiVisible}
        setIsVisible={setUiVisible}
      />
      
    </div>
  );
};

export default App;
