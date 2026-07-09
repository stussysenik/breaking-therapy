// <DisplayHeadline> — server-first display type. The <h1>/<h2> carrying the real
// statement text is ALWAYS rendered (the design's baseline); the R3F island draws
// the same string in the calligraphic SDF face as aria-hidden decoration stacked
// over it. If the island can't mount — no WebGL2, GL failure, reduced-motion on a
// metered link — only this HTML remains, indistinguishable from correct. The
// `story-title` class carries the cross-document view-transition-name.
import type { ReactNode } from "react";
import { SceneCanvas } from "./SceneCanvas";

export interface DisplayHeadlineProps {
  readonly children: string;
  readonly level?: 1 | 2;
}

export function DisplayHeadline({ children, level = 1 }: DisplayHeadlineProps): ReactNode {
  const Heading = level === 2 ? "h2" : "h1";
  return (
    <div className="story-headline" style={{ position: "relative" }}>
      <Heading className="story-title">{children}</Heading>
      <div className="story-headline__gl" aria-hidden="true">
        <SceneCanvas text={children} />
      </div>
    </div>
  );
}
