"use client";
// client-justified: the R3F canvas island (native-first budget, island 1 of ≤5).
// The server-rendered poster IS the whole experience on its own; this island only
// *adds* the WebGL scene, and only when the platform can render it (WebGL2 present,
// motion allowed, not a metered connection) AND the canvas is near the viewport or
// under pointer intent. The heavy three/drei module sits behind lazy() so it never
// touches the shell, the LCP path, or a poster-only render.
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";

const Scene = lazy(() => import("./Scene"));

/** Is the client both capable of and permitted to render the decoration? */
function canRenderScene(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return false;
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (conn?.saveData) return false;
  try {
    return Boolean(document.createElement("canvas").getContext("webgl2"));
  } catch {
    return false;
  }
}

export interface SceneCanvasProps {
  readonly text: string;
  readonly poster?: ReactNode;
}

export function SceneCanvas({ text, poster }: SceneCanvasProps): ReactNode {
  const host = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (!canRenderScene()) return;
    const el = host.current;
    if (!el) return;
    let armed = false;
    const arm = (): void => {
      if (armed) return;
      armed = true;
      setMounted(true);
    };
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            arm();
            io.disconnect();
          }
        }
      },
      { rootMargin: "200px" },
    );
    io.observe(el);
    el.addEventListener("pointerenter", arm, { once: true });
    return () => {
      io.disconnect();
      el.removeEventListener("pointerenter", arm);
    };
  }, []);

  const fallback = poster ?? null;
  return (
    <div ref={host} data-webgl-host aria-hidden="true" style={{ viewTransitionName: "none" }}>
      {mounted ? <Suspense fallback={fallback}><Scene text={text} /></Suspense> : fallback}
    </div>
  );
}
