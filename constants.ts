
import { SimulationConfig, GameMode } from './types';

export const BALL_COLORS = [
  '#f5e0dc', // Rosewater
  '#f2cdcd', // Flamingo
  '#f5c2e7', // Pink
  '#cba6f7', // Mauve
  '#f38ba8', // Red
  '#eba0ac', // Maroon
  '#f5a97f', // Peach
  '#f9e2af', // Yellow
  '#a6e3a1', // Green
  '#94e2d5', // Teal
  '#89dceb', // Sky
  '#74c7ec', // Sapphire
  '#89b4fa', // Blue
  '#b4befe', // Lavender
];

export const PLAYER_COLORS = [
  '#89b4fa', // Blue Team
  '#f38ba8', // Red Team
  '#a6e3a1', // Green Team
  '#f9e2af', // Yellow Team
];

export const OBSTACLE_COLOR = '#45475a'; // Surface1

export const DEFAULT_CONFIG: SimulationConfig = {
  gravity: 1.0,
  gravityX: 0.0,
  friction: 0.005,
  airFriction: 0.001,
  restitution: 0.9,
  density: 0.002,
  timeScale: 1.0,
  spawnRate: 0,
  maxBalls: 300,
  enableSound: false,
  musicEnabled: false,
  showGrid: true,
  trailLength: 5,
  magnetism: 0,
  lowLatency: false,
};

export const MODE_DESCRIPTIONS: Record<GameMode, string> = {
  [GameMode.FREEFORM]: "Sandbox. Draw terrain, drag balls, experiment.",
  [GameMode.GRAVITY_WELLS]: "Heavy objects bend space. Form solar systems.",
  [GameMode.COLOR_WARS]: "Tactical tag. Faster balls convert enemies.",
  [GameMode.ENERGY_CASCADE]: "Kinetic energy creates life. High impact = new balls.",
  [GameMode.ZEN]: "Fluid dynamics. Relax and watch the flow.",
  [GameMode.GRAVITY_SPLIT]: "Opposing forces. Side repulsors keep balls alive.",
  [GameMode.INFECTION]: "The horde multiplies. Survive the outbreak.",
  [GameMode.BATTLE]: "Survival of the fittest. Grow big enough to trigger a Singularity."
};
