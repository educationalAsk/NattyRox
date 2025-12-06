import { useEffect, useRef, useState } from "react";
import { motion, useAnimation, useMotionValue } from "framer-motion";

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
      className="relative w-screen h-screen bg-background overflow-hidden flex items-center justify-center"
    >
      <StarField count={100} dimensions={dimensions} />
      <Spaceship bounds={dimensions} />
      
      <div className="absolute bottom-8 left-8 text-muted-foreground/50 text-sm pointer-events-none select-none">
        <h1 className="text-2xl font-bold text-primary/80 mb-1">V-WING</h1>
        <p>VECTOR: [AUTONOMOUS]</p>
        <p>STATUS: ENGAGED</p>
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
    <div className="absolute inset-0 z-0">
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
  const controls = useAnimation();
  
  useEffect(() => {
    if (bounds.width === 0 || bounds.height === 0) return;

    const animateShip = async () => {
      // Define a path or random movement
      // Let's make it fly across the screen diagonally first
      
      while (true) {
        // Random start point on the edge
        const side = Math.floor(Math.random() * 4); // 0: top, 1: right, 2: bottom, 3: left
        let startX, startY, endX, endY;
        const padding = 100;

        switch (side) {
          case 0: // Top
            startX = Math.random() * bounds.width;
            startY = -padding;
            endX = Math.random() * bounds.width;
            endY = bounds.height + padding;
            break;
          case 1: // Right
            startX = bounds.width + padding;
            startY = Math.random() * bounds.height;
            endX = -padding;
            endY = Math.random() * bounds.height;
            break;
          case 2: // Bottom
            startX = Math.random() * bounds.width;
            startY = bounds.height + padding;
            endX = Math.random() * bounds.width;
            endY = -padding;
            break;
          case 3: // Left
            startX = -padding;
            startY = Math.random() * bounds.height;
            endX = bounds.width + padding;
            endY = Math.random() * bounds.height;
            break;
        }

        // Calculate angle
        // The V shape: Point is at the bottom (positive Y relative to SVG center).
        // If we want the point to lead, we need to rotate it so the point faces the velocity vector.
        // dx, dy is the movement vector.
        const dx = endX! - startX!;
        const dy = endY! - startY!;
        
        // At 0 rotation, the V points DOWN (positive Y).
        // Angle of movement vector: Math.atan2(dy, dx)
        // atan2(0, 1) = 0 (Right).
        // atan2(1, 0) = PI/2 (Down).
        // So if we move Down, angle is 90 deg. The ship points Down at 0 deg.
        // So Rotation = angle - 90 deg.
        
        const angleRad = Math.atan2(dy, dx);
        const angleDeg = (angleRad * 180) / Math.PI;
        
        // Correction: 
        // SVG: V shape points DOWN.
        // If moving DOWN (90deg), we want 0 rotation.
        // If moving RIGHT (0deg), we want -90 rotation.
        // If moving UP (-90deg), we want 180 rotation.
        // Formula: Rotation = angleDeg - 90.
        const rotation = angleDeg - 90;

        // Reset to start
        await controls.set({ 
          x: startX, 
          y: startY, 
          rotate: rotation,
          opacity: 0,
          scale: 0.5
        });

        // Appear
        await controls.start({
          opacity: 1,
          scale: 1,
          transition: { duration: 0.5 }
        });

        // Fly
        await controls.start({
          x: endX,
          y: endY,
          transition: { 
            duration: Math.random() * 2 + 3, // 3-5 seconds
            ease: "linear"
          }
        });
        
        // Loop delay
        await new Promise(r => setTimeout(r, 500));
      }
    };

    animateShip();
  }, [bounds, controls]);

  return (
    <motion.div
      className="absolute z-10 w-16 h-16 pointer-events-none drop-shadow-[0_0_15px_rgba(34,211,238,0.8)]"
      animate={controls}
      initial={{ opacity: 0 }}
    >
      {/* The Spaceship V Shape */}
      {/* Default orientation: Pointing DOWN */}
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
          stroke="rgba(255,255,255,0.5)"
          strokeWidth="2"
          initial={{ opacity: 0.5 }}
          animate={{ opacity: [0.4, 0.8, 0.4] }}
          transition={{ duration: 0.2, repeat: Infinity }}
        />
        
        {/* Cockpit detail */}
        <circle cx="50" cy="50" r="3" fill="black" fillOpacity="0.5" />
      </svg>
      
      {/* Trailing effect */}
      <motion.div 
        className="absolute top-0 left-1/2 -translate-x-1/2 w-1 h-20 bg-gradient-to-t from-primary/0 to-primary/50 blur-sm origin-bottom"
        style={{ top: '-60px' }} // Behind the engine (which is at the top of the V in local coords? No, V points down.)
        // Wait, if V points DOWN (50, 90 is tip), then engines are at top (20,20 and 80,20).
        // Actually, the "hollow" part is at the top.
        // My path: 20,20 -> 50,90 -> 80,20 -> 50,40 -> 20,20.
        // Yes, 50,90 is the TIP. 20,20 and 80,20 are the wings.
        // Engines would be at the back (top).
      />
    </motion.div>
  );
}
