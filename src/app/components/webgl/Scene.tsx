// The one and only <Canvas> in the app — the heavy WebGL module, reached solely
// through lazy() from <SceneCanvas>. No "use client" directive: it is already
// inside a client boundary (its only importer is the lazy() call in the island),
// so the RSC bundler places it in the client graph automatically. Demand-driven
// and DPR-capped: the frame only redraws when something invalidates it.
import { Canvas, useFrame } from "@react-three/fiber";
import { AdaptiveDpr, PerformanceMonitor, Preload, Text } from "@react-three/drei";
import { useRef, type ReactNode } from "react";
import type { Group } from "three";
import { useMotionInvalidate, useMotionValue } from "../motion";

// three parses sRGB hex, not oklch, so the GL layer mirrors the ink token
// (palette.ink ≈ oklch(14.5% …)) as a hex constant. GL is aria-hidden decoration;
// exact colorimetric parity with the HTML is not load-bearing.
const INK = "#171514";

interface HeadlineProps {
  readonly text: string;
}

/** The calligraphic SDF headline. A MotionValue drives a sub-pixel scale through
 *  the demand-driven loop — the reference wiring for the invalidate bridge: read
 *  with `.get()` inside useFrame, write to a transform, never call setState here. */
function Headline({ text }: HeadlineProps): ReactNode {
  const group = useRef<Group>(null);
  const bleed = useMotionValue(1);
  useMotionInvalidate([bleed]);
  useFrame(() => {
    const g = group.current;
    if (g) g.scale.setScalar(bleed.get());
  });
  return (
    <group ref={group}>
      <Text
        fontSize={0.9}
        color={INK}
        anchorX="center"
        anchorY="middle"
        letterSpacing={-0.03}
        outlineWidth={0.006}
        outlineColor={INK}
        outlineBlur={0.012}
      >
        {text}
      </Text>
    </group>
  );
}

export interface SceneProps {
  readonly text: string;
}

export default function Scene({ text }: SceneProps): ReactNode {
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 2]}
      gl={{ antialias: false, powerPreference: "high-performance", stencil: false }}
      performance={{ min: 0.5 }}
      style={{ viewTransitionName: "none" }}
    >
      {/* PerformanceMonitor feeds a quality factor that AdaptiveDpr consumes — no
          per-frame React state needed. */}
      <PerformanceMonitor />
      <AdaptiveDpr pixelated />
      <Headline text={text} />
      <Preload all />
    </Canvas>
  );
}
