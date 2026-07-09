// The landing statement — route "/" in statement mode. One held sentence, the
// same display-headline treatment the tee pages use, and a single way forward
// into the drop. Zero client JS beyond the optional WebGL decoration.
import type { ReactNode } from "react";
import { StoryMode } from "@kernel/story/mode";
import { StoryPage } from "../components/story/StoryPage";
import { DisplayHeadline } from "../components/webgl/DisplayHeadline";

export function HomePage(): ReactNode {
  return (
    <StoryPage mode={StoryMode.statement}>
      <p className="story-eyebrow">breaking therapy</p>
      <DisplayHeadline>break the pattern, not yourself</DisplayHeadline>
      <p className="story-lede">
        a tee label for the work of staying well. topology-inspired graphics,
        printed on demand, worn as a statement. no accounts, no noise — just the
        drop.
      </p>
      <a className="story-cta" href="/drops">
        see the drop &rarr;
      </a>
    </StoryPage>
  );
}
