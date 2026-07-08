// 404 as a statement, not an error dump. "Polish uniformly: one neglected
// corner makes the whole product feel unpolished" (design philosophy).
import type { ReactNode } from "react";
import { StoryMode } from "@kernel/story/mode";
import { StoryPage } from "../components/story/StoryPage";

export function NotFoundPage(): ReactNode {
  return (
    <StoryPage mode={StoryMode.statement}>
      <h1>this page broke with therapy</h1>
      <p>the thing you wanted isn&rsquo;t here. the work still is.</p>
      <a href="/drops">see the drop &rarr;</a>
    </StoryPage>
  );
}
