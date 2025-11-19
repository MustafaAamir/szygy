
export enum GameMode {
  FREEFORM = 'Freeform',
  GRAVITY_WELLS = 'Gravity Wells',
  COLOR_WARS = 'Color Wars',
  ENERGY_CASCADE = 'Energy Cascade',
  ZEN = 'Zen',
  GRAVITY_SPLIT = 'Gravity Split',
  INFECTION = 'Infection',
  BATTLE = 'Battle Royale'
}

export enum ToolType {
  CURSOR = 'Cursor',
  BRUSH = 'Terrain Brush',
  STREAM = 'Ball Stream'
}

export interface SimulationConfig {
  gravity: number;
  gravityX: number; // Horizontal gravity
  friction: number;
  airFriction: number; // Drag
  restitution: number; // Bounciness
  density: number;
  timeScale: number;
  spawnRate: number; 
  maxBalls: number;
  enableSound: boolean;
  musicEnabled: boolean; // Generative music
  showGrid: boolean;
  trailLength: number;
  magnetism: number; 
  lowLatency: boolean; 
}

export interface BallData {
  id: number;
  color: string;
  radius: number;
  velocity: { x: number; y: number };
}

export interface Stats {
  ballCount: number;
  totalEnergy: number;
  fps: number;
  taggedBall?: {
    speed: number;
    mass: number;
    id: number;
  } | null;
}
