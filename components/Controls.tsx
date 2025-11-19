
import React, { useState } from 'react';
import { SimulationConfig } from '../types';
import { audioService } from '../services/audioService';
import { Settings2, Volume2, VolumeX, Trash2, MonitorPlay, Sliders, Music2, Mic, Square } from 'lucide-react';

interface ControlsProps {
  config: SimulationConfig;
  setConfig: React.Dispatch<React.SetStateAction<SimulationConfig>>;
  onClear: () => void;
  isOpen: boolean;
  setIsOpen: (v: boolean) => void;
}

const Controls: React.FC<ControlsProps> = ({ config, setConfig, onClear, isOpen, setIsOpen }) => {
  const [expertMode, setExpertMode] = useState(false);
  const [isRecording, setIsRecording] = useState(false);

  const handleChange = (key: keyof SimulationConfig, value: number | boolean) => {
    setConfig(prev => ({ ...prev, [key]: value }));
  };

  const handleRecord = async () => {
      if (isRecording) return;
      setIsRecording(true);
      try {
        await audioService.recordCustomSound();
      } catch (err) {
        console.error("Recording failed", err);
      }
      setIsRecording(false);
  };

  if (!isOpen) {
    return (
      <button 
        onClick={() => setIsOpen(true)}
        className="absolute top-4 left-4 z-10 p-2 bg-cat-surface0/80 backdrop-blur text-cat-text rounded-lg hover:bg-cat-surface1 transition-colors border border-cat-surface1 shadow-lg"
      >
        <Settings2 size={24} />
      </button>
    );
  }

  return (
    <div className="absolute top-4 left-4 z-10 w-80 bg-cat-mantle/95 backdrop-blur-md rounded-xl border border-cat-surface0 shadow-2xl flex flex-col p-4 max-h-[85vh] overflow-y-auto text-cat-text animate-in slide-in-from-left-4 fade-in duration-200 scrollbar-hide">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-lg font-bold flex items-center gap-2 text-cat-lavender">
          <Settings2 size={20} />
          Config
        </h2>
        <button onClick={() => setIsOpen(false)} className="text-cat-overlay0 hover:text-cat-red">×</button>
      </div>

      <div className="space-y-5">
        
        {/* Toggles Row */}
        <div className="flex gap-2">
            <button 
                onClick={() => handleChange('enableSound', !config.enableSound)}
                className={`flex-1 p-2 rounded-lg transition-colors flex items-center justify-center gap-2 ${config.enableSound ? 'bg-cat-green text-cat-crust' : 'bg-cat-surface0 text-cat-subtext0'}`}
                title="Toggle Audio"
            >
                {config.enableSound ? <Volume2 size={18} /> : <VolumeX size={18} />}
            </button>
            
            <button 
                onClick={() => handleChange('musicEnabled', !config.musicEnabled)}
                className={`flex-1 p-2 rounded-lg transition-colors flex items-center justify-center gap-2 ${config.musicEnabled ? 'bg-cat-mauve text-cat-crust' : 'bg-cat-surface0 text-cat-subtext0'}`}
                title="Lo-Fi Music"
            >
                <Music2 size={18} />
            </button>
            
             <button 
                onClick={() => handleChange('lowLatency', !config.lowLatency)}
                className={`flex-1 p-2 rounded-lg transition-colors flex items-center justify-center gap-2 ${config.lowLatency ? 'bg-cat-yellow text-cat-crust' : 'bg-cat-surface0 text-cat-subtext0'}`}
                title="Low Latency Mode"
            >
                <MonitorPlay size={18} />
            </button>
        </div>

        {/* Custom Audio Recorder */}
        {config.enableSound && (
            <div className="p-3 bg-cat-surface0/30 rounded-lg border border-cat-surface0">
                <label className="text-xs text-cat-subtext0 mb-2 block">Custom Collision Sound</label>
                <div className="flex gap-2">
                     <button 
                        onClick={handleRecord}
                        disabled={isRecording}
                        className={`flex-1 py-1.5 rounded text-xs font-medium flex items-center justify-center gap-1 transition-colors ${isRecording ? 'bg-cat-red text-cat-crust animate-pulse' : 'bg-cat-surface1 hover:bg-cat-surface2'}`}
                     >
                         {isRecording ? <Square size={12} fill="currentColor" /> : <Mic size={12} />}
                         {isRecording ? "Recording..." : "Record"}
                     </button>
                     <button 
                        onClick={() => audioService.clearCustomSound()}
                        className="px-3 rounded bg-cat-surface1 hover:bg-cat-red hover:text-cat-crust text-cat-subtext0 transition-colors"
                     >
                         <Trash2 size={12} />
                     </button>
                </div>
            </div>
        )}

        <div className="h-px bg-cat-surface0" />

        {/* Basic Controls */}
        <ControlSlider 
          label="Gravity Y" 
          value={config.gravity} 
          min={-2} max={2} step={0.1} 
          onChange={(v) => handleChange('gravity', v)} 
        />

        <ControlSlider 
          label="Bounciness" 
          value={config.restitution} 
          min={0.1} max={1.2} step={0.1} 
          onChange={(v) => handleChange('restitution', v)} 
        />
        
         <ControlSlider 
            label="Trail Length"
            value={config.trailLength}
            min={0} max={20} step={1}
            onChange={(v) => handleChange('trailLength', v)}
        />

        <div className="flex items-center justify-between pt-2">
            <span className="text-sm font-medium flex items-center gap-2">
                <Sliders size={16} className="text-cat-mauve" /> Expert Settings
            </span>
             <input 
                type="checkbox" 
                checked={expertMode} 
                onChange={(e) => setExpertMode(e.target.checked)}
                className="w-4 h-4 accent-cat-mauve" 
             />
        </div>

        {expertMode && (
            <div className="space-y-4 p-3 bg-cat-crust/50 rounded-lg border border-cat-surface0 animate-in fade-in zoom-in-95 duration-200">
                <ControlSlider 
                  label="Gravity X" 
                  value={config.gravityX} 
                  min={-2} max={2} step={0.1} 
                  onChange={(v) => handleChange('gravityX', v)} 
                  color="accent-cat-sky"
                />
                
                <ControlSlider 
                  label="Magnetism (Neg=Repel)" 
                  value={config.magnetism} 
                  min={-5} max={5} step={0.1} 
                  onChange={(v) => handleChange('magnetism', v)} 
                  color="accent-cat-pink"
                />

                <ControlSlider 
                  label="Air Resistance" 
                  value={config.airFriction} 
                  min={0} max={0.1} step={0.001} 
                  onChange={(v) => handleChange('airFriction', v)} 
                  color="accent-cat-teal"
                />

                <ControlSlider 
                  label="Friction" 
                  value={config.friction} 
                  min={0} max={0.1} step={0.001} 
                  onChange={(v) => handleChange('friction', v)} 
                  color="accent-cat-teal"
                />
                
                <ControlSlider 
                    label="Density"
                    value={config.density}
                    min={0.001} max={0.1} step={0.001}
                    onChange={(v) => handleChange('density', v)}
                    color="accent-cat-maroon"
                />
                
                <ControlSlider 
                    label="Time Scale"
                    value={config.timeScale}
                    min={0.1} max={3} step={0.1}
                    onChange={(v) => handleChange('timeScale', v)}
                    color="accent-cat-yellow"
                />
            </div>
        )}

        <button 
          onClick={onClear}
          className="w-full py-2 mt-4 bg-cat-red/20 text-cat-red border border-cat-red/50 rounded-lg hover:bg-cat-red hover:text-cat-crust transition-all flex items-center justify-center gap-2"
        >
          <Trash2 size={16} /> Reset
        </button>
      </div>
    </div>
  );
};

const ControlSlider = ({ label, value, min, max, step, onChange, color = "accent-cat-lavender" }: any) => (
  <div className="space-y-1">
    <div className="flex justify-between text-xs text-cat-subtext0">
      <span>{label}</span>
      <span className="font-mono">{value.toFixed(3)}</span>
    </div>
    <input 
      type="range" 
      min={min} max={max} step={step} 
      value={value} 
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className={`w-full h-1 bg-cat-surface0 rounded-lg appearance-none cursor-pointer ${color}`}
    />
  </div>
);

export default Controls;
