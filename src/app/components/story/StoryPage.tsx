// <StoryPage mode> — the single narrative container for a route. Server-rendered
// by default (no "use client"). Exactly one per page: a nested StoryPage is a
// design error, and rather than crash (the onion bans throw) it degrades to a
// diagnostic marker so the outer page stays intact.
import { createContext, useContext, type ReactNode } from "react";
import { layoutName, type StoryMode } from "@kernel/story/mode";

const InsideStory = createContext(false);

export interface StoryPageProps {
  readonly mode: StoryMode;
  readonly children?: ReactNode;
}

export function StoryPage({ mode, children }: StoryPageProps): ReactNode {
  const nested = useContext(InsideStory);
  if (nested) {
    // Second storytelling mode on one page is forbidden — render nothing but a
    // marker the layer above (and the lesson) can detect. No second layout.
    return <div data-story-nested="true" hidden />;
  }
  return (
    <InsideStory.Provider value={true}>
      <main data-story-mode={mode.kind} data-layout={layoutName(mode)}>
        {children}
      </main>
    </InsideStory.Provider>
  );
}
