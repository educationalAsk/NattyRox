import { useEffect, useRef, useState } from "react";
import { motion, useMotionValue } from "framer-motion";
import { ArrowUp, ArrowLeft, ArrowRight, MousePointer2 } from "lucide-react";

export default function SpaceshipScene() {
  // Dimensions of the viewport
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const containerRef = useRef<HTMLDivElement>(null);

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
      className="relative w-screen h-screen bg-background overflow-hidden flex items-center justify-center touch-none"
    >
      {/* Visible Boundary - Complementary to Cyan (Primary) is Red/Orange */}
      <div className="absolute inset-0 border-[5px] border-[hsl(0,100%,60%)] pointer-events-none z-20 opacity-50 shadow-[inset_0_0_20px_rgba(255,0,0,0.2)]" />

      <StarField count={100} dimensions={dimensions} />
      <Spaceship bounds={dimensions} />
      
      {/* UI Overlay */}
      <div className="absolute top-8 left-8 text-muted-foreground/50 text-sm pointer-events-none select-none">
        <h1 className="text-2xl font-bold text-primary/80 mb-1">V-WING</h1>
        <p>VECTOR: [MANUAL]</p>
        <p>STATUS: ENGAGED</p>
        <div className="mt-4 text-xs opacity-70">
          <p>CONTROLS:</p>
          <p>ARROW KEYS / ON-SCREEN</p>
        </div>
      </div>
    </div>
  );
}

function StarField({ count, dimensions }: { count: number, dimensions: { width: number, height: number } }) {
  // Use a stable random seed effect or just simple random for stars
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

function Spaceship({ bounds }: { bounds: { width: number, height: number } }) {
  // Physics state (using refs for loop without re-renders)
  const physics = useRef({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    rotation: 0, // Degrees. 0 = Pointing Down (SVG default)
    thrusting: false,
    boosting: false,
    rotatingLeft: false,
    rotatingRight: false
  });
  
  // Motion values for direct DOM manipulation
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotate = useMotionValue(0);
  
  // Initialize position to center
  useEffect(() => {
    if (bounds.width > 0 && bounds.height > 0 && physics.current.x === 0) {
      physics.current.x = bounds.width / 2;
      physics.current.y = bounds.height / 2;
    }
  }, [bounds]);

  // Input handling
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.key) {
        case "ArrowLeft": physics.current.rotatingLeft = true; break;
        case "ArrowRight": physics.current.rotatingRight = true; break;
        case "ArrowUp": 
        case " ": // Space
          physics.current.thrusting = true; break;
        case "Shift":
          physics.current.boosting = true; break;
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      switch (e.key) {
        case "ArrowLeft": physics.current.rotatingLeft = false; break;
        case "ArrowRight": physics.current.rotatingRight = false; break;
        case "ArrowUp": 
        case " ":
          physics.current.thrusting = false; break;
        case "Shift":
          physics.current.boosting = false; break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, []);

  // Visual thrust state for React render (engine glow)
  const [isThrusting, setIsThrusting] = useState(false);
  const [isBoosting, setIsBoosting] = useState(false);

  // Physics Loop
  useEffect(() => {
    let animationFrameId: number;
    
    const update = () => {
      const p = physics.current;
      
      // Constants
      const ROTATION_SPEED = 4;
      const THRUST_POWER = 0.15;
      const FRICTION = 0.98;
      
      // Update Rotation
      if (p.rotatingLeft) p.rotation -= ROTATION_SPEED;
      if (p.rotatingRight) p.rotation += ROTATION_SPEED;
      
      // Update Thrust
      if (p.thrusting) {
        // Boost multiplier (2x thrust when boost is active)
        const boostMultiplier = p.boosting ? 2 : 1;
        const currentThrust = THRUST_POWER * boostMultiplier;

        // Convert rotation to radians. 
        // SVG points DOWN at 0 rotation.
        // So 0 deg = (0, 1) vector. 
        // Math: angle 0 is (1, 0). 
        // So we need to shift by 90 deg (PI/2).
        const rad = (p.rotation - 90) * (Math.PI / 180);
        
        // Wait, standard math:
        // 0 deg = Right. 90 deg = Down.
        // My SVG points Down. So at 0 rotation, it points Down (90 deg).
        // So vector angle = rotation + 90.
        const angleRad = (p.rotation + 90) * (Math.PI / 180);
        
        p.vx += Math.cos(angleRad) * currentThrust;
        p.vy += Math.sin(angleRad) * currentThrust;
      }
      
      // Apply Friction
      p.vx *= FRICTION;
      p.vy *= FRICTION;
      
      // Update Position
      p.x += p.vx;
      p.y += p.vy;
      
      // Screen Wrapping
      // Use the ship's diagonal radius to ensure it's fully off-screen before wrapping
      // Ship is 64x64 (w-16), radius 32. Diagonal radius ~46px.
      const WRAP_THRESHOLD = 46; 
      // User requested left boundary to be extended by 92px
      const LEFT_BOUNDARY_OFFSET = 92;
      // User requested right boundary to be reduced by 46px
      const RIGHT_BOUNDARY_REDUCTION = 46;
      // User requested top boundary to be extended by 92px + 184px (total 276px)
      const TOP_BOUNDARY_OFFSET = 276;

      const rightLimit = bounds.width + WRAP_THRESHOLD - RIGHT_BOUNDARY_REDUCTION;
      const leftLimit = -(WRAP_THRESHOLD + LEFT_BOUNDARY_OFFSET);
      const topLimit = -(WRAP_THRESHOLD + TOP_BOUNDARY_OFFSET);

      if (bounds.width > 0) {
        if (p.x < leftLimit) p.x = rightLimit;
        if (p.x > rightLimit) p.x = leftLimit;
        
        if (p.y < topLimit) p.y = bounds.height + WRAP_THRESHOLD;
        if (p.y > bounds.height + WRAP_THRESHOLD) p.y = topLimit;
      }

      // Sync visual state
      x.set(p.x - 32); // Center anchor (64px width / 2)
      y.set(p.y - 32);
      rotate.set(p.rotation);
      
      // Sync React state for engine glow (with debounce/check to avoid too many renders)
      if (p.thrusting !== isThrusting) {
         // This causes re-renders every frame if I'm not careful, but only changes on state change.
         // Since isThrusting is in dependency array of this effect, it would restart loop.
         // We need to decouple the loop from the state update.
         // Actually, let's just use a ref for the visual component too or use MotionValue for opacity.
      }
      
      animationFrameId = requestAnimationFrame(update);
    };

    animationFrameId = requestAnimationFrame(update);
    return () => cancelAnimationFrame(animationFrameId);
  }, [bounds, isThrusting, x, y, rotate]); // Re-run if bounds change

  // Separate effect for syncing thrust state to React for the glow UI
  // This is a bit "poll-y" but better than breaking the physics loop
  useEffect(() => {
    const interval = setInterval(() => {
      if (physics.current.thrusting !== isThrusting) {
        setIsThrusting(physics.current.thrusting);
      }
      if (physics.current.boosting !== isBoosting) {
        setIsBoosting(physics.current.boosting);
      }
    }, 100);
    return () => clearInterval(interval);
  }, [isThrusting, isBoosting]);

  // Touch handlers
  const startThrust = () => { physics.current.thrusting = true; };
  const endThrust = () => { physics.current.thrusting = false; };
  const startBoost = () => { physics.current.boosting = true; physics.current.thrusting = true; }; // Auto-thrust on boost button
  const endBoost = () => { physics.current.boosting = false; physics.current.thrusting = false; };
  const startLeft = () => { physics.current.rotatingLeft = true; };
  const endLeft = () => { physics.current.rotatingLeft = false; };
  const startRight = () => { physics.current.rotatingRight = true; };
  const endRight = () => { physics.current.rotatingRight = false; };

  return (
    <>
      <motion.div
        className="absolute z-10 w-16 h-16 pointer-events-none"
        style={{ x, y, rotate }}
      >
        <div className="relative w-full h-full drop-shadow-[0_0_15px_rgba(34,211,238,0.8)]">
             {/* The Spaceship V Shape */}
          <svg 
            viewBox="0 0 100 100" 
            fill="none" 
            xmlns="http://www.w3.org/2000/svg"
            className="w-full h-full text-primary"
          >
            {/* Main V Body */}
            <path 
              d="M 20 20 L 50 90 L 80 20 L 50 40 L 20 20 Z" 
              fill="currentColor"
              stroke="currentColor"
              strokeWidth="2"
            />
            
            {/* Engine Glow / Exhaust */}
            <motion.path
              d="M 40 30 L 50 10 L 60 30"
              stroke="rgba(255,255,255,0.8)"
              strokeWidth="3"
              animate={{ 
                opacity: isThrusting ? [0.6, 1, 0.6] : 0,
                pathLength: isThrusting ? 1 : 0
              }}
              transition={{ duration: 0.1, repeat: isThrusting ? Infinity : 0 }}
            />
            
            {/* Cockpit detail */}
            <circle cx="50" cy="50" r="3" fill="black" fillOpacity="0.5" />
          </svg>
          
          {/* Trailing effect (only when thrusting) */}
          <motion.div 
            className={`absolute top-0 left-1/2 -translate-x-1/2 w-1 bg-gradient-to-t ${isBoosting ? 'from-orange-500/0 to-orange-500/80' : 'from-primary/0 to-primary/80'} blur-sm origin-bottom`}
            style={{ 
              top: '-40px',
              height: '60px'
            }}
            animate={{ 
              opacity: isThrusting ? 0.8 : 0,
              scaleY: isThrusting ? (isBoosting ? [1.5, 2.5, 1.5] : [1, 1.5, 1]) : 0.5 
            }}
            transition={{ duration: 0.1 }}
          />
        </div>
      </motion.div>

      {/* On-screen Controls */}
      <div className="absolute bottom-8 right-8 flex gap-4 z-50 items-end">
        <div className="flex gap-2">
            <button 
                className="w-16 h-16 rounded-full bg-secondary/80 border border-primary/20 backdrop-blur-sm flex items-center justify-center active:bg-primary/20 active:border-primary active:scale-95 transition-all"
                onPointerDown={startLeft}
                onPointerUp={endLeft}
                onPointerLeave={endLeft}
            >
                <ArrowLeft className="w-6 h-6 text-primary" />
            </button>
            <button 
                className="w-16 h-16 rounded-full bg-secondary/80 border border-primary/20 backdrop-blur-sm flex items-center justify-center active:bg-primary/20 active:border-primary active:scale-95 transition-all"
                onPointerDown={startRight}
                onPointerUp={endRight}
                onPointerLeave={endRight}
            >
                <ArrowRight className="w-6 h-6 text-primary" />
            </button>
        </div>
        
        <div className="flex flex-col gap-2">
            <button 
                className={`w-14 h-14 rounded-full border border-orange-500/50 backdrop-blur-sm flex items-center justify-center active:scale-95 transition-all ${isBoosting ? 'bg-orange-500/30 shadow-[0_0_15px_rgba(249,115,22,0.5)]' : 'bg-secondary/80'}`}
                onPointerDown={startBoost}
                onPointerUp={endBoost}
                onPointerLeave={endBoost}
            >
                <span className="text-[10px] font-bold text-orange-500 tracking-widest">2X</span>
            </button>
            
            <button 
                className="w-20 h-20 rounded-full bg-primary/10 border-2 border-primary/50 backdrop-blur-sm flex items-center justify-center active:bg-primary/30 active:scale-95 transition-all"
                onPointerDown={startThrust}
                onPointerUp={endThrust}
                onPointerLeave={endThrust}
            >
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
