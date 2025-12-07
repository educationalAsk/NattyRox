import { useEffect, useRef, useState } from "react";
import { motion, useMotionValue } from "framer-motion";
import { ArrowUp, ArrowLeft, ArrowRight, MousePointer2, Crosshair } from "lucide-react";

// Types
type Projectile = {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  createdAt: number;
};

type Asteroid = {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number; // radius
  rotation: number;
  rotationSpeed: number;
  points: string; // Polygon points
};

export default function SpaceshipScene() {
  // Dimensions of the viewport
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const containerRef = useRef<HTMLDivElement>(null);
  const [score, setScore] = useState(0);

  useEffect(() => {
    const updateDimensions = () => {
      if (containerRef.current) {
        setDimensions({
          width: containerRef.current.clientWidth,
          height: containerRef.current.clientHeight,
        });
      }
    };
    
    updateDimensions();
    window.addEventListener("resize", updateDimensions);
    return () => window.removeEventListener("resize", updateDimensions);
  }, []);

  return (
    <div 
      ref={containerRef} 
      className="relative w-screen h-screen bg-background overflow-hidden flex items-center justify-center touch-none select-none"
    >
      {/* Visible Boundary - Complementary to Cyan (Primary) is Red/Orange */}
      <div className="absolute inset-0 border-[5px] border-[hsl(0,100%,60%)] pointer-events-none z-20 opacity-50 shadow-[inset_0_0_20px_rgba(255,0,0,0.2)]" />

      <StarField count={100} dimensions={dimensions} />
      <GameEngine dimensions={dimensions} onScoreUpdate={setScore} />
      
      {/* UI Overlay */}
      <div className="absolute top-8 left-8 text-muted-foreground/50 text-sm pointer-events-none select-none z-50">
        <h1 className="text-2xl font-bold text-primary/80 mb-1">V-WING</h1>
        <p>VECTOR: [MANUAL]</p>
        <p>STATUS: ENGAGED</p>
        <p className="mt-2 text-xl text-primary font-mono">SCORE: {score.toString().padStart(6, '0')}</p>
        <div className="mt-4 text-xs opacity-70">
          <p>CONTROLS:</p>
          <p>ARROW KEYS / ON-SCREEN</p>
          <p>SPACE / F TO FIRE</p>
          <p>SHIFT TO BOOST</p>
        </div>
      </div>
    </div>
  );
}

function StarField({ count, dimensions }: { count: number, dimensions: { width: number, height: number } }) {
  const stars = Array.from({ length: count }).map((_, i) => ({
    id: i,
    x: Math.random() * 100, // percent
    y: Math.random() * 100, // percent
    size: Math.random() * 2 + 1,
    opacity: Math.random() * 0.7 + 0.3,
    duration: Math.random() * 3 + 2,
  }));

  return (
    <div className="absolute inset-0 z-0 pointer-events-none">
      {stars.map((star) => (
        <motion.div
          key={star.id}
          className="absolute rounded-full bg-white"
          style={{
            left: `${star.x}%`,
            top: `${star.y}%`,
            width: star.size,
            height: star.size,
            opacity: star.opacity,
          }}
          animate={{
            opacity: [star.opacity, star.opacity * 0.3, star.opacity],
          }}
          transition={{
            duration: star.duration,
            repeat: Infinity,
            ease: "easeInOut",
          }}
        />
      ))}
    </div>
  );
}

function GameEngine({ dimensions, onScoreUpdate }: { dimensions: { width: number, height: number }, onScoreUpdate: (score: (prev: number) => number) => void }) {
  // Game State Refs (Mutable for performance loop)
  const shipPhysics = useRef({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    rotation: 0, // Degrees. 0 = Pointing Down (SVG default)
    thrusting: false,
    boosting: false,
    rotatingLeft: false,
    rotatingRight: false,
    firing: false,
    lastFired: 0
  });

  const projectilesRef = useRef<Projectile[]>([]);
  const asteroidsRef = useRef<Asteroid[]>([]);
  const lastAsteroidSpawn = useRef(0);

  // Motion values for ship (direct DOM manipulation)
  const shipX = useMotionValue(0);
  const shipY = useMotionValue(0);
  const shipRotate = useMotionValue(0);

  // React state for visual effects that need re-renders
  const [isThrusting, setIsThrusting] = useState(false);
  const [isBoosting, setIsBoosting] = useState(false);
  const [projectiles, setProjectiles] = useState<Projectile[]>([]); // For rendering
  const [asteroids, setAsteroids] = useState<Asteroid[]>([]); // For rendering

  // Initialize position
  useEffect(() => {
    if (dimensions.width > 0 && dimensions.height > 0 && shipPhysics.current.x === 0) {
      shipPhysics.current.x = dimensions.width / 2;
      shipPhysics.current.y = dimensions.height / 2;
    }
  }, [dimensions]);

  // Input Handling
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      switch (e.key) {
        case "ArrowLeft": shipPhysics.current.rotatingLeft = true; break;
        case "ArrowRight": shipPhysics.current.rotatingRight = true; break;
        case "ArrowUp": shipPhysics.current.thrusting = true; break;
        case "Shift": shipPhysics.current.boosting = true; break;
        case " ": 
        case "f":
        case "F":
          shipPhysics.current.firing = true; break;
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      switch (e.key) {
        case "ArrowLeft": shipPhysics.current.rotatingLeft = false; break;
        case "ArrowRight": shipPhysics.current.rotatingRight = false; break;
        case "ArrowUp": shipPhysics.current.thrusting = false; break;
        case "Shift": shipPhysics.current.boosting = false; break;
        case " ": 
        case "f":
        case "F":
          shipPhysics.current.firing = false; break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, []);

  // Helpers
  const generateAsteroidPolygon = (radius: number) => {
    const points: string[] = [];
    const segments = 8;
    for (let i = 0; i < segments; i++) {
      const angle = (i / segments) * Math.PI * 2;
      const variance = Math.random() * 0.4 + 0.8; // 0.8 to 1.2
      const r = radius * variance;
      points.push(`${Math.cos(angle) * r},${Math.sin(angle) * r}`);
    }
    return points.join(" ");
  };

  const spawnAsteroid = (time: number) => {
    const side = Math.floor(Math.random() * 4);
    let x, y, vx, vy;
    const padding = 50;
    const speed = Math.random() * 1 + 0.5;

    // Determine spawn position and velocity (towards center-ish)
    switch(side) {
      case 0: // Top
        x = Math.random() * dimensions.width; y = -padding;
        vx = (Math.random() - 0.5) * speed; vy = speed;
        break;
      case 1: // Right
        x = dimensions.width + padding; y = Math.random() * dimensions.height;
        vx = -speed; vy = (Math.random() - 0.5) * speed;
        break;
      case 2: // Bottom
        x = Math.random() * dimensions.width; y = dimensions.height + padding;
        vx = (Math.random() - 0.5) * speed; vy = -speed;
        break;
      default: // Left
        x = -padding; y = Math.random() * dimensions.height;
        vx = speed; vy = (Math.random() - 0.5) * speed;
        break;
    }

    // Determine size (large or debris)
    const isDebris = Math.random() > 0.7;
    const size = isDebris ? Math.random() * 10 + 10 : Math.random() * 20 + 30;

    asteroidsRef.current.push({
      id: time + Math.random(),
      x, y, vx, vy,
      size,
      rotation: 0,
      rotationSpeed: (Math.random() - 0.5) * 2,
      points: generateAsteroidPolygon(size)
    });
  };

  // Main Game Loop
  useEffect(() => {
    let animationFrameId: number;
    
    const update = (time: number) => {
      if (dimensions.width === 0) return;

      const p = shipPhysics.current;
      
      // --- SHIP PHYSICS ---
      const ROTATION_SPEED = 4;
      const THRUST_POWER = 0.15;
      const FRICTION = 0.98;
      
      if (p.rotatingLeft) p.rotation -= ROTATION_SPEED;
      if (p.rotatingRight) p.rotation += ROTATION_SPEED;
      
      if (p.thrusting) {
        const boostMultiplier = p.boosting ? 2 : 1;
        const currentThrust = THRUST_POWER * boostMultiplier;
        const angleRad = (p.rotation + 90) * (Math.PI / 180);
        
        p.vx += Math.cos(angleRad) * currentThrust;
        p.vy += Math.sin(angleRad) * currentThrust;
      }
      
      p.vx *= FRICTION;
      p.vy *= FRICTION;
      p.x += p.vx;
      p.y += p.vy;
      
      // Screen Wrapping (Ship)
      const WRAP_THRESHOLD = 46; 
      const LEFT_BOUNDARY_OFFSET = 92;
      const RIGHT_BOUNDARY_REDUCTION = 46;
      const TOP_BOUNDARY_OFFSET = 276;
      const rightLimit = dimensions.width + WRAP_THRESHOLD - RIGHT_BOUNDARY_REDUCTION;
      const leftLimit = -(WRAP_THRESHOLD + LEFT_BOUNDARY_OFFSET);
      const topLimit = -(WRAP_THRESHOLD + TOP_BOUNDARY_OFFSET);

      if (p.x < leftLimit) p.x = rightLimit;
      if (p.x > rightLimit) p.x = leftLimit;
      if (p.y < topLimit) p.y = dimensions.height + WRAP_THRESHOLD;
      if (p.y > dimensions.height + WRAP_THRESHOLD) p.y = topLimit;

      // Update Motion Values
      shipX.set(p.x - 32);
      shipY.set(p.y - 32);
      shipRotate.set(p.rotation);

      // --- WEAPONS ---
      if (p.firing && time - p.lastFired > 250) { // Fire rate limit (250ms)
        const angleRad = (p.rotation + 90) * (Math.PI / 180);
        const muzzleVelocity = 10;
        
        // Spawn projectile at nose of ship
        // Nose is 45px from center in direction of rotation
        const noseX = p.x + Math.cos(angleRad) * 45;
        const noseY = p.y + Math.sin(angleRad) * 45;

        projectilesRef.current.push({
          id: time,
          x: noseX,
          y: noseY,
          vx: p.vx + Math.cos(angleRad) * muzzleVelocity,
          vy: p.vy + Math.sin(angleRad) * muzzleVelocity,
          rotation: p.rotation,
          createdAt: time
        });
        p.lastFired = time;
      }

      // Update Projectiles
      for (let i = projectilesRef.current.length - 1; i >= 0; i--) {
        const proj = projectilesRef.current[i];
        proj.x += proj.vx;
        proj.y += proj.vy;
        
        // Remove if off screen (with margin) or too old
        if (
          proj.x < -100 || proj.x > dimensions.width + 100 ||
          proj.y < -100 || proj.y > dimensions.height + 100 ||
          time - proj.createdAt > 2000
        ) {
          projectilesRef.current.splice(i, 1);
        }
      }

      // --- ASTEROIDS ---
      // Spawn logic
      if (time - lastAsteroidSpawn.current > 1000) { // Spawn every 1s
        if (asteroidsRef.current.length < 15) { // Max asteroids
          spawnAsteroid(time);
          lastAsteroidSpawn.current = time;
        }
      }

      // Update Asteroids & Collision
      for (let i = asteroidsRef.current.length - 1; i >= 0; i--) {
        const ast = asteroidsRef.current[i];
        ast.x += ast.vx;
        ast.y += ast.vy;
        ast.rotation += ast.rotationSpeed;

        // Wrap Asteroids
        if (ast.x < -100) ast.x = dimensions.width + 100;
        if (ast.x > dimensions.width + 100) ast.x = -100;
        if (ast.y < -100) ast.y = dimensions.height + 100;
        if (ast.y > dimensions.height + 100) ast.y = -100;

        // Check Collision with Projectiles
        let destroyed = false;
        for (let j = projectilesRef.current.length - 1; j >= 0; j--) {
          const proj = projectilesRef.current[j];
          const dx = ast.x - proj.x;
          const dy = ast.y - proj.y;
          const dist = Math.sqrt(dx*dx + dy*dy);

          if (dist < ast.size + 5) { // Hit!
            // Remove projectile
            projectilesRef.current.splice(j, 1);
            
            // Score
            onScoreUpdate(s => s + (ast.size > 25 ? 100 : 200)); // Small ones hard to hit -> more points
            
            // Split if large
            if (ast.size > 25) {
              // Create 2 debris
              for(let k=0; k<2; k++) {
                asteroidsRef.current.push({
                  id: time + Math.random(),
                  x: ast.x,
                  y: ast.y,
                  vx: (Math.random() - 0.5) * 4,
                  vy: (Math.random() - 0.5) * 4,
                  size: ast.size / 2,
                  rotation: 0,
                  rotationSpeed: (Math.random() - 0.5) * 5,
                  points: generateAsteroidPolygon(ast.size / 2)
                });
              }
            }
            
            destroyed = true;
            break; // Projectile only hits one thing
          }
        }
        
        if (destroyed) {
          asteroidsRef.current.splice(i, 1);
        }
      }

      // Sync React State for Rendering (Throttled?)
      // We need to render projectiles and asteroids. 
      // Doing this every frame might be heavy but let's try.
      // Optimization: Only set state if arrays changed? No, positions change every frame.
      // Framer Motion handles the ship, but standard React state handles the lists.
      // This is the bottleneck in React Game Dev.
      // We will just set state.
      setProjectiles([...projectilesRef.current]);
      setAsteroids([...asteroidsRef.current]);
      
      // Sync UI states
      if (p.thrusting !== isThrusting) setIsThrusting(p.thrusting);
      if (p.boosting !== isBoosting) setIsBoosting(p.boosting);

      animationFrameId = requestAnimationFrame((t) => update(t));
    };

    animationFrameId = requestAnimationFrame((t) => update(t));
    return () => cancelAnimationFrame(animationFrameId);
  }, [dimensions, onScoreUpdate, isThrusting, isBoosting, shipX, shipY, shipRotate]);

  // Touch Handlers
  const startThrust = () => { shipPhysics.current.thrusting = true; };
  const endThrust = () => { shipPhysics.current.thrusting = false; };
  const startBoost = () => { shipPhysics.current.boosting = true; shipPhysics.current.thrusting = true; };
  const endBoost = () => { shipPhysics.current.boosting = false; shipPhysics.current.thrusting = false; };
  const startLeft = () => { shipPhysics.current.rotatingLeft = true; };
  const endLeft = () => { shipPhysics.current.rotatingLeft = false; };
  const startRight = () => { shipPhysics.current.rotatingRight = true; };
  const endRight = () => { shipPhysics.current.rotatingRight = false; };
  const fire = () => { shipPhysics.current.firing = true; setTimeout(() => shipPhysics.current.firing = false, 100); };

  return (
    <>
      {/* Ship */}
      <motion.div
        className="absolute z-10 w-16 h-16 pointer-events-none"
        style={{ x: shipX, y: shipY, rotate: shipRotate }}
      >
        <div className="relative w-full h-full drop-shadow-[0_0_15px_rgba(34,211,238,0.8)]">
          <svg viewBox="0 0 100 100" fill="none" className="w-full h-full text-primary">
            <path d="M 20 20 L 50 90 L 80 20 L 50 40 L 20 20 Z" fill="currentColor" stroke="currentColor" strokeWidth="2" />
            <motion.path
              d="M 40 30 L 50 10 L 60 30"
              stroke="rgba(255,255,255,0.8)"
              strokeWidth="3"
              animate={{ opacity: isThrusting ? [0.6, 1, 0.6] : 0, pathLength: isThrusting ? 1 : 0 }}
              transition={{ duration: 0.1, repeat: isThrusting ? Infinity : 0 }}
            />
            <circle cx="50" cy="50" r="3" fill="black" fillOpacity="0.5" />
          </svg>
          <motion.div 
            className={`absolute top-0 left-1/2 -translate-x-1/2 w-1 bg-gradient-to-t ${isBoosting ? 'from-orange-500/0 to-orange-500/80' : 'from-primary/0 to-primary/80'} blur-sm origin-bottom`}
            style={{ top: '-40px', height: '60px' }}
            animate={{ opacity: isThrusting ? 0.8 : 0, scaleY: isThrusting ? (isBoosting ? [1.5, 2.5, 1.5] : [1, 1.5, 1]) : 0.5 }}
            transition={{ duration: 0.1 }}
          />
        </div>
      </motion.div>

      {/* Projectiles */}
      {projectiles.map(p => (
        <div
          key={p.id}
          className="absolute w-2 h-6 bg-primary rounded-full shadow-[0_0_10px_var(--color-primary)]"
          style={{
            left: p.x,
            top: p.y,
            transform: `translate(-50%, -50%) rotate(${p.rotation + 90}deg)`
          }}
        />
      ))}

      {/* Asteroids */}
      {asteroids.map(a => (
        <div
          key={a.id}
          className="absolute text-muted-foreground/80"
          style={{
            left: a.x,
            top: a.y,
            width: a.size * 2,
            height: a.size * 2,
            transform: `translate(-50%, -50%) rotate(${a.rotation}deg)`
          }}
        >
          <svg viewBox={`-${a.size} -${a.size} ${a.size*2} ${a.size*2}`} className="w-full h-full overflow-visible">
            <polygon points={a.points} fill="currentColor" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
          </svg>
        </div>
      ))}

      {/* Controls */}
      <div className="absolute bottom-8 right-8 flex gap-4 z-50 items-end">
        <div className="flex gap-2">
            <button className="w-16 h-16 rounded-full bg-secondary/80 border border-primary/20 backdrop-blur-sm flex items-center justify-center active:bg-primary/20 active:border-primary active:scale-95 transition-all"
                onPointerDown={startLeft} onPointerUp={endLeft} onPointerLeave={endLeft}>
                <ArrowLeft className="w-6 h-6 text-primary" />
            </button>
            <button className="w-16 h-16 rounded-full bg-secondary/80 border border-primary/20 backdrop-blur-sm flex items-center justify-center active:bg-primary/20 active:border-primary active:scale-95 transition-all"
                onPointerDown={startRight} onPointerUp={endRight} onPointerLeave={endRight}>
                <ArrowRight className="w-6 h-6 text-primary" />
            </button>
        </div>
        
        <div className="flex flex-col gap-2">
            <div className="flex gap-2">
               <button className="w-14 h-14 rounded-full bg-destructive/20 border border-destructive/50 backdrop-blur-sm flex items-center justify-center active:bg-destructive/40 active:scale-95 transition-all"
                  onPointerDown={fire}>
                  <Crosshair className="w-6 h-6 text-destructive" />
               </button>
               <button className={`w-14 h-14 rounded-full border border-orange-500/50 backdrop-blur-sm flex items-center justify-center active:scale-95 transition-all ${isBoosting ? 'bg-orange-500/30 shadow-[0_0_15px_rgba(249,115,22,0.5)]' : 'bg-secondary/80'}`}
                  onPointerDown={startBoost} onPointerUp={endBoost} onPointerLeave={endBoost}>
                  <span className="text-[10px] font-bold text-orange-500 tracking-widest">2X</span>
               </button>
            </div>
            
            <button className="w-20 h-20 rounded-full bg-primary/10 border-2 border-primary/50 backdrop-blur-sm flex items-center justify-center active:bg-primary/30 active:scale-95 transition-all self-end"
                onPointerDown={startThrust} onPointerUp={endThrust} onPointerLeave={endThrust}>
                <div className="flex flex-col items-center">
                    <ArrowUp className="w-8 h-8 text-primary mb-1" />
                    <span className="text-[10px] font-bold text-primary tracking-widest">THRUST</span>
                </div>
            </button>
        </div>
      </div>
    </>
  );
}
