
import Matter from 'matter-js';
import { SimulationConfig, GameMode, BallData } from '../types';
import { BALL_COLORS, PLAYER_COLORS, OBSTACLE_COLOR } from '../constants';
import { audioService } from './audioService';

// Extend Matter types to support custom properties
interface CustomBody extends Matter.Body {
  render: Matter.IBodyRenderOptions & {
    fillStyle?: string;
    opacity?: number;
  };
  isInfected?: boolean;
  initialRadius?: number;
  isTerrain?: boolean;
}

export class PhysicsEngine {
  public engine: Matter.Engine;
  private mode: GameMode = GameMode.FREEFORM;
  private config: SimulationConfig;
  private width: number = 800;
  private height: number = 600;
  
  public mouseConstraint: Matter.MouseConstraint | null = null;
  public taggedBodyId: number | null = null;
  
  private lastTerrainX: number | null = null;
  private lastTerrainY: number | null = null;

  constructor(config: SimulationConfig) {
    this.config = config;
    this.engine = Matter.Engine.create({
      constraintIterations: 4, 
      positionIterations: 8, 
      velocityIterations: 8,
    });
    
    this.engine.enableSleeping = false; 
    this.updateConfig(config);

    this.registerEvents();
  }

  resize(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.createBoundaries();
    
    if (this.mode === GameMode.GRAVITY_SPLIT) {
        this.reset();
    }
  }

  setMode(mode: GameMode) {
    this.mode = mode;
    this.reset();
  }

  updateConfig(newConfig: SimulationConfig) {
    this.config = newConfig;
    this.engine.gravity.y = newConfig.gravity;
    this.engine.gravity.x = newConfig.gravityX;
    this.engine.gravity.scale = 0.001;
    this.engine.timing.timeScale = newConfig.timeScale;
    
    Matter.Composite.allBodies(this.engine.world).forEach(body => {
      if (!body.isStatic && body.label === 'ball') {
        body.friction = newConfig.friction;
        body.frictionAir = newConfig.airFriction;
        body.restitution = newConfig.restitution;
        body.density = newConfig.density;
      }
    });
  }

  reset() {
    // Keep terrain if in freeform, otherwise clear everything
    if (this.mode === GameMode.FREEFORM) {
        const bodiesToRemove = Matter.Composite.allBodies(this.engine.world).filter(b => !b.isStatic || b.label !== 'terrain');
        Matter.World.remove(this.engine.world, bodiesToRemove);
        this.createBoundaries();
    } else {
        Matter.Composite.clear(this.engine.world, false, true);
        this.createBoundaries();
    }
    
    this.taggedBodyId = null;
    
    switch (this.mode) {
        case GameMode.GRAVITY_WELLS:
            this.spawnGravityWells();
            break;
        case GameMode.GRAVITY_SPLIT:
            this.engine.gravity.y = 0; 
            this.spawnGravitySplitMechanics();
            break;
        case GameMode.INFECTION:
            this.spawnBall(this.width/2, this.height/2, '#a6e3a1'); // Patient zero
            break;
        case GameMode.BATTLE:
             this.spawnObstacles();
             // Spawn initial gladiators
             for(let i=0; i<20; i++) {
                 this.spawnBall(
                     this.width * 0.1 + Math.random() * this.width * 0.8, 
                     this.height * 0.1 + Math.random() * this.height * 0.8
                 );
             }
             break;
        default:
            // Default spawn for other modes
            for(let i=0; i<10; i++) {
                this.spawnBall(this.width/2 + (Math.random() - 0.5) * 50, this.height/3 + (Math.random() - 0.5) * 50);
            }
            break;
    }
  }

  resetStroke() {
      this.lastTerrainX = null;
      this.lastTerrainY = null;
  }

  addTerrain(x: number, y: number) {
      const radius = 15;
      
      if (this.lastTerrainX !== null && this.lastTerrainY !== null) {
          const dist = Math.hypot(x - this.lastTerrainX, y - this.lastTerrainY);
          if (dist < radius * 0.5) return; 
          
          if (dist > radius) {
              const steps = Math.ceil(dist / (radius * 0.8));
              for (let i = 1; i < steps; i++) {
                  const ix = this.lastTerrainX + (x - this.lastTerrainX) * (i / steps);
                  const iy = this.lastTerrainY + (y - this.lastTerrainY) * (i / steps);
                  this.createTerrainBody(ix, iy, radius);
              }
          }
      }

      this.createTerrainBody(x, y, radius);
      this.lastTerrainX = x;
      this.lastTerrainY = y;
  }

  private createTerrainBody(x: number, y: number, radius: number) {
      const terrain = Matter.Bodies.circle(x, y, radius, {
          isStatic: true,
          label: 'terrain',
          render: { fillStyle: '#585b70' }, 
          restitution: 0.2,
          friction: 0.5
      });
      Matter.World.add(this.engine.world, terrain);
  }

  spawnGravityWells() {
    const well = Matter.Bodies.circle(this.width / 2, this.height / 2, 40, {
      isStatic: true,
      render: { fillStyle: '#181825' }, 
      label: 'attractor',
      plugin: { attractor: true }
    });
    Matter.World.add(this.engine.world, well);
  }

  // Add repellents so balls don't get stuck in Gravity Split
  spawnGravitySplitMechanics() {
      // Corner Repulsors
      const size = 100;
      const corners = [
          { x: 0, y: 0 },
          { x: this.width, y: 0 },
          { x: this.width, y: this.height },
          { x: 0, y: this.height }
      ];
      const repulsors = corners.map(pos => Matter.Bodies.circle(pos.x, pos.y, size, {
          isStatic: true, isSensor: true, label: 'repulsor', render: { visible: false } 
      }));

      // Side Wall Repulsors (Tall rectangles along the sides)
      const wallThickness = 60;
      const leftWall = Matter.Bodies.rectangle(0, this.height/2, wallThickness, this.height, {
          isStatic: true, isSensor: true, label: 'wall_repulsor', render: { visible: false }
      });
      const rightWall = Matter.Bodies.rectangle(this.width, this.height/2, wallThickness, this.height, {
          isStatic: true, isSensor: true, label: 'wall_repulsor', render: { visible: false }
      });

      Matter.World.add(this.engine.world, [...repulsors, leftWall, rightWall]);
  }

  spawnObstacles() {
      if (this.mode === GameMode.BATTLE) {
           const obstacles = [];
           const cx = this.width/2;
           const cy = this.height/2;
           
           // Create a pyramid of crates (Angry Birds style)
           const boxSize = 40;
           const rows = 5;
           for (let i = 0; i < rows; i++) {
               for (let j = 0; j <= i; j++) {
                    obstacles.push(Matter.Bodies.rectangle(
                        cx - (i * boxSize / 2) + (j * boxSize),
                        cy + 100 - (rows * boxSize) + (i * boxSize),
                        boxSize, boxSize, 
                        { 
                            isStatic: false, 
                            label: 'box', 
                            density: 0.01, // Heavy
                            friction: 0.8,
                            render: { fillStyle: OBSTACLE_COLOR } 
                        }
                    ));
               }
           }
           
           // Add some static platforms
           obstacles.push(Matter.Bodies.rectangle(cx, cy + 125, 300, 20, { isStatic: true, label: 'platform', render: { fillStyle: '#585b70' } }));

           Matter.World.add(this.engine.world, obstacles);
      }
  }

  spawnBall(x: number, y: number, forceColor?: string, inheritVelocity?: {x: number, y: number}) {
    const count = Matter.Composite.allBodies(this.engine.world).filter(b => b.label === 'ball').length;
    if (count >= this.config.maxBalls) return;

    const radius = 8 + Math.random() * 10;
    const color = forceColor || BALL_COLORS[Math.floor(Math.random() * BALL_COLORS.length)];
    
    const ball = Matter.Bodies.circle(x, y, radius, {
      restitution: this.config.restitution,
      friction: this.config.friction,
      frictionAir: this.config.airFriction,
      density: this.config.density,
      render: { fillStyle: color },
      label: 'ball'
    }) as CustomBody;

    ball.initialRadius = radius;

    if (inheritVelocity) {
        Matter.Body.setVelocity(ball, inheritVelocity);
    } else {
        Matter.Body.setVelocity(ball, {
            x: (Math.random() - 0.5) * 5,
            y: (Math.random() - 0.5) * 5
        });
    }

    Matter.World.add(this.engine.world, ball);
    
    if (this.mode === GameMode.INFECTION && !forceColor && count === 0) {
        ball.isInfected = true;
        ball.render.fillStyle = '#a6e3a1';
    }
  }

  createBoundaries() {
    const bodies = Matter.Composite.allBodies(this.engine.world);
    const walls = bodies.filter(b => b.label === 'wall');
    Matter.World.remove(this.engine.world, walls);

    const thickness = 2000; 
    const wallOptions = { 
      isStatic: true, 
      restitution: 1.0, 
      friction: 0,
      render: { visible: false },
      label: 'wall'
    };

    Matter.World.add(this.engine.world, [
      Matter.Bodies.rectangle(this.width / 2, -thickness/2, this.width * 3, thickness, wallOptions),
      Matter.Bodies.rectangle(this.width / 2, this.height + thickness/2, this.width * 3, thickness, wallOptions),
      Matter.Bodies.rectangle(this.width + thickness/2, this.height / 2, thickness, this.height * 3, wallOptions),
      Matter.Bodies.rectangle(-thickness/2, this.height / 2, thickness, this.height * 3, wallOptions)
    ]);
  }

  addMouseControl(canvas: HTMLCanvasElement) {
    if (this.mouseConstraint) {
      Matter.World.remove(this.engine.world, this.mouseConstraint);
    }

    const mouse = Matter.Mouse.create(canvas);
    const mouseConstraint = Matter.MouseConstraint.create(this.engine, {
      mouse: mouse,
      constraint: {
        stiffness: 0.2,
        render: { visible: false }
      }
    });

    this.mouseConstraint = mouseConstraint;
    Matter.World.add(this.engine.world, mouseConstraint);
  }

  tagBallAt(x: number, y: number) {
     const bodies = Matter.Query.point(Matter.Composite.allBodies(this.engine.world), { x, y });
     const ball = bodies.find(b => b.label === 'ball');
     if (ball) {
         this.taggedBodyId = ball.id;
     } else {
         this.taggedBodyId = null;
     }
  }

  private registerEvents() {
    Matter.Events.on(this.engine, 'collisionStart', (event) => {
      const pairs = event.pairs;
      
      pairs.forEach(pair => {
        const bodyA = pair.bodyA as CustomBody;
        const bodyB = pair.bodyB as CustomBody;

        if (this.config.enableSound) {
           const speed = Math.hypot(bodyA.velocity.x - bodyB.velocity.x, bodyA.velocity.y - bodyB.velocity.y);
           if (speed > 2 && !bodyA.isSensor && !bodyB.isSensor) {
               audioService.playCollision(speed, (bodyA.mass + bodyB.mass) / 2);
           }
        }

        if (this.mode === GameMode.COLOR_WARS) {
          this.handleColorWars(bodyA, bodyB);
        } else if (this.mode === GameMode.ENERGY_CASCADE) {
           this.handleEnergyCascade(bodyA, bodyB);
        } else if (this.mode === GameMode.INFECTION) {
           this.handleInfection(bodyA, bodyB);
        } else if (this.mode === GameMode.BATTLE) {
            this.handleBattle(bodyA, bodyB);
        }
      });
    });

    Matter.Events.on(this.engine, 'beforeUpdate', () => {
        const bodies = Matter.Composite.allBodies(this.engine.world);
        const attractors = bodies.filter(b => b.label === 'attractor' || b.label === 'black_hole');
        const repulsors = bodies.filter(b => b.label === 'repulsor' || b.label === 'wall_repulsor');
        const balls = bodies.filter(b => b.label === 'ball');

        // Magnetism (Positive = Attract, Negative = Repel)
        if (Math.abs(this.config.magnetism) > 0) {
            const strength = this.config.magnetism * 0.0001;
            const isRepulsive = this.config.magnetism < 0;
            
            for (let i = 0; i < balls.length; i++) {
                for (let j = i + 1; j < balls.length; j++) {
                    const b1 = balls[i];
                    const b2 = balls[j];
                    const dx = b2.position.x - b1.position.x;
                    const dy = b2.position.y - b1.position.y;
                    const distSq = dx*dx + dy*dy;

                    const minRange = isRepulsive ? 0 : 100;
                    const maxRange = isRepulsive ? 20000 : 40000;

                    if (distSq > minRange && distSq < maxRange) { 
                        const f = (b1.mass * b2.mass * strength) / Math.sqrt(distSq);
                        Matter.Body.applyForce(b1, b1.position, { x: dx * f, y: dy * f });
                        Matter.Body.applyForce(b2, b2.position, { x: -dx * f, y: -dy * f });
                    }
                }
            }
        }

        bodies.forEach(body => {
            if (body.isStatic && body.label !== 'ball') return; 

            // Safety Net: Anti-tunneling
            const maxVel = 60; 
            if (Math.abs(body.velocity.x) > maxVel || Math.abs(body.velocity.y) > maxVel) {
                Matter.Body.setVelocity(body, { 
                    x: Math.max(Math.min(body.velocity.x, maxVel), -maxVel), 
                    y: Math.max(Math.min(body.velocity.y, maxVel), -maxVel) 
                });
            }
            
            if (body.position.y > this.height + 200 || body.position.y < -200 || 
                body.position.x > this.width + 200 || body.position.x < -200) {
                Matter.Body.setPosition(body, {
                    x: this.width / 2,
                    y: this.height / 2
                });
                Matter.Body.setVelocity(body, { x: 0, y: 0 });
            }

            if (this.mode === GameMode.GRAVITY_SPLIT) {
                // Strong horizontal gravity split
                const forceX = body.position.x < this.width / 2 ? -0.001 : 0.001;
                Matter.Body.applyForce(body, body.position, { x: forceX * body.mass, y: 0 });
            }

            // Handle Attractors
            attractors.forEach(attractor => {
                if (attractor === body) return;
                const dx = attractor.position.x - body.position.x;
                const dy = attractor.position.y - body.position.y;
                const distSq = dx*dx + dy*dy;
                
                const multiplier = attractor.label === 'black_hole' ? 0.5 : 0.05;
                const range = attractor.label === 'black_hole' ? 1000000 : 250000;

                if (distSq > 100 && distSq < range) { 
                    const forceMagnitude = (multiplier * body.mass) / Math.sqrt(distSq);
                    Matter.Body.applyForce(body, body.position, {
                        x: dx * forceMagnitude * 0.01,
                        y: dy * forceMagnitude * 0.01
                    });
                }
            });
            
            // Handle Repulsors (Corner + Wall)
            repulsors.forEach(repulsor => {
                 // Specialized logic for rectangular wall repulsors vs circular corner repulsors
                 if (repulsor.label === 'wall_repulsor') {
                     // Push away horizontally
                     if (Math.abs(body.position.x - repulsor.position.x) < 100) {
                         const dir = body.position.x < this.width/2 ? 1 : -1; // Push towards center
                         Matter.Body.applyForce(body, body.position, { x: dir * 0.005 * body.mass, y: 0 });
                     }
                 } else {
                     // Circular corner repulsor
                     const dx = body.position.x - repulsor.position.x;
                     const dy = body.position.y - repulsor.position.y;
                     const distSq = dx*dx + dy*dy;
                     if (distSq < 40000) { 
                         const force = 0.005 * body.mass;
                         const dist = Math.sqrt(distSq);
                         Matter.Body.applyForce(body, body.position, {
                             x: (dx / dist) * force,
                             y: (dy / dist) * force
                         });
                     }
                 }
            });
        });
    });
  }

  private handleBattle(bodyA: CustomBody, bodyB: CustomBody) {
      if (bodyA.isStatic || bodyB.isStatic || bodyA.isSensor || bodyB.isSensor) {
           // Black Hole Consumption
           if (bodyA.label === 'black_hole' && !bodyB.isStatic) {
               Matter.World.remove(this.engine.world, bodyB);
           } else if (bodyB.label === 'black_hole' && !bodyA.isStatic) {
               Matter.World.remove(this.engine.world, bodyA);
           }
           return;
      }

      const vA = Matter.Vector.magnitude(bodyA.velocity);
      const vB = Matter.Vector.magnitude(bodyB.velocity);
      
      const impactSpeed = Matter.Vector.magnitude(Matter.Vector.sub(bodyA.velocity, bodyB.velocity));

      if (impactSpeed > 4) {
          const speedDiff = vA - vB;
          
          if (Math.abs(speedDiff) > 1) {
              const winner = speedDiff > 0 ? bodyA : bodyB;
              const loser = speedDiff > 0 ? bodyB : bodyA;
              
              // Reduced growth rate
              const growthRate = 1.02;
              const shrinkRate = 0.8;
              
              Matter.Body.scale(loser, shrinkRate, shrinkRate);
              
              // Only grow if not already huge
              if ((winner.circleRadius || 10) < 70) {
                 Matter.Body.scale(winner, growthRate, growthRate);
              }
              
              // Visual flash
              winner.render.fillStyle = '#ffffff';
              setTimeout(() => {
                 if(winner && winner.label !== 'black_hole') winner.render.fillStyle = winner.render.fillStyle === '#ffffff' ? '#cba6f7' : winner.render.fillStyle;
              }, 50);

              // Eliminate tiny balls
              if ((loser.circleRadius || 5) < 4) {
                  Matter.World.remove(this.engine.world, loser);
              }
              
              // THE SINGULARITY CHECK
              if ((winner.circleRadius || 10) > 60) {
                  this.transformToBlackHole(winner);
              }
          }
      }
  }

  private transformToBlackHole(body: CustomBody) {
      Matter.Body.setStatic(body, true);
      body.label = 'black_hole';
      body.render.fillStyle = '#11111b'; 
      Matter.Body.setMass(body, 100000);
      Matter.Body.setVelocity(body, { x: 0, y: 0 });
      Matter.Body.setAngularVelocity(body, 0);
  }

  private handleInfection(bodyA: CustomBody, bodyB: CustomBody) {
      const isInfectedA = bodyA.isInfected;
      const isInfectedB = bodyB.isInfected;

      if (isInfectedA !== isInfectedB && !bodyA.isStatic && !bodyB.isStatic) {
          const victim = isInfectedA ? bodyB : bodyA;
          victim.isInfected = true;
          victim.render.fillStyle = '#a6e3a1'; 
          if (Math.random() < 0.3) {
              this.spawnBall(
                  victim.position.x + (Math.random() - 0.5) * 20,
                  victim.position.y + (Math.random() - 0.5) * 20,
                  '#a6e3a1',
                  { x: victim.velocity.x * -1, y: victim.velocity.y * -1 }
              );
          }
      }
  }

  private handleColorWars(bodyA: Matter.Body, bodyB: Matter.Body) {
     const speedA = Matter.Vector.magnitude(bodyA.velocity);
     const speedB = Matter.Vector.magnitude(bodyB.velocity);

     if (speedA > speedB + 2 && !bodyA.isStatic && !bodyB.isStatic) {
        bodyB.render.fillStyle = bodyA.render.fillStyle;
     } else if (speedB > speedA + 2 && !bodyA.isStatic && !bodyB.isStatic) {
        bodyA.render.fillStyle = bodyB.render.fillStyle;
     }
  }

  private handleEnergyCascade(bodyA: Matter.Body, bodyB: Matter.Body) {
     const collisionEnergy = Matter.Vector.magnitude(Matter.Vector.sub(bodyA.velocity, bodyB.velocity));
     if (collisionEnergy > 20) {
       const midX = (bodyA.position.x + bodyB.position.x) / 2;
       const midY = (bodyA.position.y + bodyB.position.y) / 2;
       
       if (Matter.Composite.allBodies(this.engine.world).length < this.config.maxBalls) {
           this.spawnBall(midX, midY, '#f9e2af'); 
       }
     }
  }
}
