"use client";
// client-justified: the narrative container is island 5 of ≤5. It owns exactly
// one invariant — "one storytelling mode per page" — enforced via a React context
// nesting guard, which the RSC server build has no createContext for. Its content
// (statements, artwork, forms) is passed as server-rendered children and streams
// untouched; only the thin wrapper + guard hydrate.
import { createContext, useContext, type Context, type ReactNode } from "react";
import { layoutName, type StoryMode } from "@kernel/story/mode";

// The context is created lazily on first render, never at module load: rwsdk's
// worker-entry introspection evaluates this module in the react-server build
// (no createContext) before the client transform applies, so a top-level call
// would crash boot. StoryPage only ever renders in the SSR/client React (where
// createContext exists), so deferring it is safe and keeps the nesting guard.
let insideStory: Context<boolean> | null = null;
const guard = (): Context<boolean> => (insideStory ??= createContext(false));

export interface StoryPageProps {
  readonly mode: StoryMode;
  readonly children?: ReactNode;
}

export function StoryPage({ mode, children }: StoryPageProps): ReactNode {
  const InsideStory = guard();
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
