"use client";
// client-justified: the single motion leaf (native-first budget, island 2 of ≤5).
// Every animation in the app funnels through here so the runtime stays out of the
// shell until something animates. `<LazyMotion strict>` forbids the full-bundle
// `motion.*` component (which would drag the whole gesture engine into the shell)
// and only permits the tree-shakeable `m`; the DOM feature bundle is fetched via
// dynamic import on first mount. The `useMotionInvalidate` bridge is what lets a
// MotionValue drive the demand-driven R3F canvas without a React re-render per frame.
import { LazyMotion, MotionConfig, m, useMotionValue } from "motion/react";
import { animate } from "motion/mini";
import { useEffect, type ReactNode } from "react";
import { useThree } from "@react-three/fiber";
import type { MotionValue } from "motion/react";

// The ~15kB DOM animation feature bundle — loaded only when the provider mounts,
// never eagerly. `domAnimation` (not `domMax`) omits layout/drag/pan gestures we
// do not use, keeping the lazy chunk small.
const loadDomAnimation = () => import("motion/react").then((mod) => mod.domAnimation);

export interface MotionProviderProps {
  readonly children?: ReactNode;
}

/** Wrap the interactive subtree once. `strict` makes any `motion.*` usage throw at
 *  dev time, forcing every call site onto the tree-shakeable `m`. */
export function MotionProvider({ children }: MotionProviderProps): ReactNode {
  return (
    <LazyMotion strict features={loadDomAnimation}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}

/** Bridge a set of MotionValues into the demand-driven R3F frameloop: every change
 *  requests exactly one frame. Read the values with `.get()` inside `useFrame` and
 *  write them to uniforms/transforms — never call `setState` there. Must be used
 *  inside the `<Canvas>` subtree (it reads the R3F `invalidate`). */
export function useMotionInvalidate(values: ReadonlyArray<MotionValue<number>>): void {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const unsubscribe = values.map((v) => v.on("change", invalidate));
    invalidate(); // paint the initial state once
    return () => {
      for (const off of unsubscribe) off();
    };
  }, [values, invalidate]);
}

export { m, animate, useMotionValue };
export type { MotionValue };
