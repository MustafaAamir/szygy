
import React, { useRef, useEffect, useCallback } from 'react';
import Matter from 'matter-js';
import { PhysicsEngine } from '../services/physicsEngine';
import { SimulationConfig, GameMode, Stats, ToolType } from '../types';

interface CanvasProps {
  config: SimulationConfig;
  mode: GameMode;
  isPlaying: boolean;
  tool: ToolType;
  onStatsUpdate: (stats: Stats) => void;
}

const Canvas: React.FC<CanvasProps> = ({ config, mode, isPlaying, tool, onStatsUpdate }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<PhysicsEngine | null>(null);
  const reqIdRef = useRef<number>(0);
  const lastFrameTimeRef = useRef<number>(0);
  const isDraggingRef = useRef(false);
  const streamIntervalRef = useRef<number | null>(null);
  
  // New: Store mouse pos for stream tool
  const mousePosRef = useRef({ x: 0, y: 0 });

  // Initialize Physics Engine
  useEffect(() => {
    if (!engineRef.current) {
      engineRef.current = new PhysicsEngine(config);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync Config
  useEffect(() => {
    engineRef.current?.updateConfig(config);
  }, [config]);

  // Sync Mode
  useEffect(() => {
    engineRef.current?.setMode(mode);
  }, [mode]);

  // Handle Resize
  useEffect(() => {
    const handleResize = () => {
      if (canvasRef.current && engineRef.current) {
        const parent = canvasRef.current.parentElement;
        if (parent) {
          canvasRef.current.width = parent.clientWidth;
          canvasRef.current.height = parent.clientHeight;
          engineRef.current.resize(parent.clientWidth, parent.clientHeight);
        }
      }
    };

    window.addEventListener('resize', handleResize);
    handleResize(); 

    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Mouse Interaction Configuration
  useEffect(() => {
    if (canvasRef.current && engineRef.current) {
        // Only attach mouse constraints if in Cursor mode
        if (tool === ToolType.CURSOR) {
            engineRef.current.addMouseControl(canvasRef.current);
        } else {
            if (engineRef.current.mouseConstraint) {
                Matter.World.remove(engineRef.current.engine.world, engineRef.current.mouseConstraint);
                engineRef.current.mouseConstraint = null;
            }
        }
    }
  }, [tool]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
      isDraggingRef.current = true;
      if (!canvasRef.current || !engineRef.current) return;

      const rect = canvasRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      
      mousePosRef.current = { x, y };

      if (tool === ToolType.BRUSH) {
          engineRef.current.resetStroke();
          engineRef.current.addTerrain(x, y);
      } else if (tool === ToolType.STREAM) {
          const spawn = () => {
             const mx = mousePosRef.current.x;
             const my = mousePosRef.current.y;
             engineRef.current?.spawnBall(mx + (Math.random()-0.5)*20, my + (Math.random()-0.5)*20);
          };
          spawn();
          if (streamIntervalRef.current) clearInterval(streamIntervalRef.current);
          streamIntervalRef.current = window.setInterval(spawn, 40); // Fast stream
      } else if (tool === ToolType.CURSOR) {
          const bodies = Matter.Query.point(Matter.Composite.allBodies(engineRef.current.engine.world), { x, y });
          const ball = bodies.find(b => b.label === 'ball');
          
          if (ball) {
              engineRef.current.taggedBodyId = ball.id;
          } else if (bodies.length === 0) {
               engineRef.current.spawnBall(x, y);
          }
      }
  }, [tool]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
      if (!canvasRef.current || !engineRef.current) return;
      
      const rect = canvasRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      
      mousePosRef.current = { x, y };

      if (isDraggingRef.current) {
          if (tool === ToolType.BRUSH) {
              engineRef.current.addTerrain(x, y);
          } 
          // NOTE: Stream tool is now handled by the interval reading mousePosRef
      }
  }, [tool]);

  const handleMouseUp = useCallback(() => {
    isDraggingRef.current = false;
    if (streamIntervalRef.current) {
        clearInterval(streamIntervalRef.current);
        streamIntervalRef.current = null;
    }
    engineRef.current?.resetStroke();
  }, []);

  // Render Loop
  const renderLoop = useCallback((time: number) => {
    if (!canvasRef.current || !engineRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d', { alpha: false }); 
    if (!ctx) return;

    const engine = engineRef.current.engine;
    
    if (isPlaying) {
       Matter.Engine.update(engine, 1000 / 60, 1); 
    }

    const delta = time - lastFrameTimeRef.current;
    lastFrameTimeRef.current = time;
    const fps = delta > 0 ? Math.round(1000 / delta) : 60;

    // --- Drawing ---
    if (config.lowLatency) {
        ctx.fillStyle = '#1e1e2e';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    } else {
        ctx.fillStyle = config.trailLength > 0 ? `rgba(30, 30, 46, ${1 / (config.trailLength + 1)})` : '#1e1e2e';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    // Draw Grid
    if (config.showGrid && !config.lowLatency) {
       ctx.strokeStyle = '#313244';
       ctx.lineWidth = 1;
       ctx.beginPath();
       const step = 100;
       for (let x = 0; x < canvas.width; x += step) {
         ctx.moveTo(x, 0);
         ctx.lineTo(x, canvas.height);
       }
       for (let y = 0; y < canvas.height; y += step) {
         ctx.moveTo(0, y);
         ctx.lineTo(canvas.width, y);
       }
       ctx.stroke();
    }

    // Draw Gravity Split Visualization
    if (mode === GameMode.GRAVITY_SPLIT && !config.lowLatency) {
        const mid = canvas.width / 2;
        const gradLeft = ctx.createLinearGradient(mid, 0, 0, 0);
        gradLeft.addColorStop(0, 'rgba(180, 190, 254, 0.05)');
        gradLeft.addColorStop(1, 'rgba(180, 190, 254, 0.2)');
        
        ctx.fillStyle = gradLeft;
        ctx.fillRect(0, 0, mid, canvas.height);
        
        const gradRight = ctx.createLinearGradient(mid, 0, canvas.width, 0);
        gradRight.addColorStop(0, 'rgba(243, 139, 168, 0.05)');
        gradRight.addColorStop(1, 'rgba(243, 139, 168, 0.2)');
        
        ctx.fillStyle = gradRight;
        ctx.fillRect(mid, 0, mid, canvas.height);

        ctx.strokeStyle = '#cdd6f4';
        ctx.setLineDash([4, 10]);
        ctx.beginPath();
        ctx.moveTo(mid, 0);
        ctx.lineTo(mid, canvas.height);
        ctx.stroke();
        ctx.setLineDash([]);
    }

    const bodies = Matter.Composite.allBodies(engine.world);
    let totalKineticEnergy = 0;
    let ballCount = 0;
    let taggedStats = null;

    ctx.lineWidth = 2;

    for (let i = 0; i < bodies.length; i++) {
      const body = bodies[i];
      if (body.label === 'wall' || body.label === 'repulsor' || body.label === 'wall_repulsor') continue;

      // Special Render for Black Hole
      if (body.label === 'black_hole') {
          ctx.fillStyle = '#000000';
          ctx.beginPath();
          ctx.arc(body.position.x, body.position.y, body.circleRadius || 50, 0, 2 * Math.PI);
          ctx.fill();
          
          // Accretion Disk Effect
          if (!config.lowLatency) {
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.arc(body.position.x, body.position.y, (body.circleRadius || 50) + 5 + Math.sin(time * 0.01) * 5, 0, 2 * Math.PI);
              ctx.stroke();
              
              ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
              ctx.beginPath();
              ctx.arc(body.position.x, body.position.y, (body.circleRadius || 50) * 2, 0, 2 * Math.PI);
              ctx.fill();
          }
          continue;
      }

      if (body.label === 'ball') {
        ballCount++;
        if (!config.lowLatency) {
            totalKineticEnergy += 0.5 * body.mass * body.speed * body.speed;
        }

        if (body.id === engineRef.current.taggedBodyId) {
            taggedStats = { speed: body.speed, mass: body.mass, id: body.id };
            
            if (!config.lowLatency) {
                ctx.strokeStyle = '#f5c2e7'; 
                ctx.beginPath();
                ctx.arc(body.position.x, body.position.y, (body.circleRadius || 10) + 8, 0, 2 * Math.PI);
                ctx.stroke();
            }
        }
      }

      // Draw Body Shape
      ctx.beginPath();
      if (body.circleRadius) {
        ctx.arc(body.position.x, body.position.y, body.circleRadius, 0, 2 * Math.PI);
      } else {
        // Rectangle / Polygon
        ctx.moveTo(body.vertices[0].x, body.vertices[0].y);
        for (let j = 1; j < body.vertices.length; j++) {
          ctx.lineTo(body.vertices[j].x, body.vertices[j].y);
        }
        ctx.closePath();
      }

      ctx.fillStyle = body.render.fillStyle as string || '#cdd6f4';
      
      if (!config.lowLatency && body.label === 'ball') {
          if (body.speed > 15) {
            ctx.shadowBlur = 10;
            ctx.shadowColor = body.render.fillStyle as string;
          } else {
            ctx.shadowBlur = 0;
          }
      }

      ctx.fill();
      
      if (!config.lowLatency && (body.isStatic || body.label === 'terrain' || body.label === 'box')) {
        ctx.strokeStyle = '#11111b';
        ctx.stroke();
      }
      
      ctx.shadowBlur = 0;
    }

    if (time % 200 < 20) {
       onStatsUpdate({
         ballCount,
         totalEnergy: Math.floor(totalKineticEnergy),
         fps,
         taggedBall: taggedStats
       });
    }

    reqIdRef.current = requestAnimationFrame(renderLoop);
  }, [isPlaying, config, mode, onStatsUpdate]);

  useEffect(() => {
    reqIdRef.current = requestAnimationFrame(renderLoop);
    return () => cancelAnimationFrame(reqIdRef.current);
  }, [renderLoop]);

  return (
    <canvas 
      ref={canvasRef} 
      className={`block w-full h-full touch-none ${tool === ToolType.CURSOR ? 'cursor-default' : 'cursor-crosshair'}`}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    />
  );
};

export default Canvas;
