
import React from 'react';
import { GameMode, Stats, ToolType } from '../types';
import { MODE_DESCRIPTIONS } from '../constants';
import { Play, Pause, Activity, Zap, Circle, Crosshair, PenTool, MousePointer2, Waves, Eye, EyeOff } from 'lucide-react';

interface HUDProps {
  mode: GameMode;
  setMode: (m: GameMode) => void;
  stats: Stats;
  isPlaying: boolean;
  setIsPlaying: (v: boolean) => void;
  tool: ToolType;
  setTool: (t: ToolType) => void;
  isVisible: boolean;
  setIsVisible: (v: boolean) => void;
}

const HUD: React.FC<HUDProps> = ({ mode, setMode, stats, isPlaying, setIsPlaying, tool, setTool, isVisible, setIsVisible }) => {
  
  const toggleTool = () => {
      if (tool === ToolType.CURSOR) setTool(ToolType.BRUSH);
      else if (tool === ToolType.BRUSH) setTool(ToolType.STREAM);
      else setTool(ToolType.CURSOR);
  };

  const getToolIcon = () => {
      switch (tool) {
          case ToolType.BRUSH: return <PenTool size={16} />;
          case ToolType.STREAM: return <Waves size={16} />;
          default: return <MousePointer2 size={16} />;
      }
  };

  // Hidden state only shows the Eye button
  if (!isVisible) {
      return (
          <div className="absolute top-4 right-4 z-50">
               <button 
                 onClick={() => setIsVisible(true)}
                 className="p-2 bg-cat-base/50 hover:bg-cat-base text-cat-subtext0 hover:text-cat-lavender rounded-lg transition-colors backdrop-blur"
               >
                   <EyeOff size={20} />
               </button>
          </div>
      );
  }

  return (
    <div className="absolute top-0 left-0 w-full h-full pointer-events-none flex flex-col justify-between p-4 z-0">
      
      {/* Top Right Controls */}
      <div className="absolute top-4 right-4 pointer-events-auto flex gap-2 z-50">
          <button 
             onClick={() => setIsVisible(false)}
             className="p-2 text-cat-subtext0 hover:text-cat-lavender hover:bg-cat-surface0/50 rounded-lg transition-colors"
             title="Hide UI"
           >
              <Eye size={20} />
          </button>
      </div>

      <div className="pointer-events-auto self-center mt-2 bg-cat-base/80 backdrop-blur rounded-full p-1 border border-cat-surface0 shadow-lg flex gap-1 overflow-x-auto max-w-[85vw] scrollbar-hide z-10">
        {Object.values(GameMode).map((m) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-all ${
              mode === m 
                ? 'bg-cat-lavender text-cat-crust shadow-md' 
                : 'text-cat-subtext0 hover:bg-cat-surface0 hover:text-cat-text'
            }`}
          >
            {m}
          </button>
        ))}
      </div>

      <div className="absolute top-20 self-center bg-cat-crust/60 backdrop-blur px-4 py-2 rounded-lg border border-cat-surface0 text-xs text-cat-subtext1 animate-fade-in text-center max-w-md z-0 pointer-events-none">
        {MODE_DESCRIPTIONS[mode]}
      </div>

      <div className="pointer-events-auto bg-cat-base/90 backdrop-blur border-t border-cat-surface0 px-6 py-3 flex flex-wrap gap-4 justify-between items-center text-cat-text z-10">
        
        <div className="flex items-center gap-4">
          <button 
            onClick={() => setIsPlaying(!isPlaying)}
            className={`w-10 h-10 rounded-full flex items-center justify-center transition-transform hover:scale-105 ${
              isPlaying ? 'bg-cat-surface1 text-cat-lavender' : 'bg-cat-lavender text-cat-crust'
            }`}
            title="Play/Pause"
          >
            {isPlaying ? <Pause size={20} /> : <Play size={20} className="ml-1" />}
          </button>

          <div className="h-8 w-px bg-cat-surface0 mx-2" />
          
          <button
             onClick={toggleTool}
             className={`px-3 py-2 rounded-lg flex items-center gap-2 text-sm font-medium transition-all ${
                 tool !== ToolType.CURSOR ? 'bg-cat-teal text-cat-crust' : 'bg-cat-surface0 text-cat-subtext0'
             }`}
             title="Cycle Tools: Cursor -> Terrain -> Stream"
          >
              {getToolIcon()}
              <span>{tool}</span>
          </button>
        </div>

        <div className="flex gap-4 sm:gap-8 text-right">
           {stats.taggedBall && (
               <StatItem 
                 icon={<Crosshair size={14} />} 
                 label="V (ID)" 
                 value={`${stats.taggedBall.speed.toFixed(1)} (${stats.taggedBall.id})`} 
                 color="text-cat-pink"
               />
           )}
           <StatItem 
             icon={<Circle size={14} />} 
             label="Entities" 
             value={stats.ballCount} 
             color="text-cat-blue"
           />
           <div className="hidden sm:block">
             <StatItem 
               icon={<Zap size={14} />} 
               label="Energy" 
               value={stats.totalEnergy.toLocaleString()} 
               color="text-cat-yellow"
             />
           </div>
           <StatItem 
             icon={<Activity size={14} />} 
             label="FPS" 
             value={stats.fps} 
             color="text-cat-green"
           />
        </div>

      </div>
    </div>
  );
};

const StatItem = ({ icon, label, value, color }: any) => (
  <div className="flex flex-col items-end">
    <div className="flex items-center gap-1 text-cat-subtext0 text-[10px] uppercase tracking-wider">
      {label}
      {icon}
    </div>
    <div className={`font-mono text-lg font-bold ${color}`}>
      {value}
    </div>
  </div>
);

export default HUD;
