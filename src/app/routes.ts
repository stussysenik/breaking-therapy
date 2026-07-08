// Route table as data — one storytelling mode per route, declared up front so
// the "modes never overlap" rule is auditable. The rwsdk worker (added at
// deploy time) maps these paths to server components; this module stays
// framework-agnostic so it can be tested without the Cloudflare runtime.
import { StoryMode, type StoryMode as Mode } from "@kernel/story/mode";

export interface RouteDef {
  readonly path: string;
  readonly mode: Mode;
}

export const routes: ReadonlyArray<RouteDef> = [
  { path: "/", mode: StoryMode.statement },
  { path: "/drops", mode: StoryMode.gallery },
  { path: "/tees/:handle", mode: StoryMode.statement },
  { path: "/cart", mode: StoryMode.statement },
  { path: "/checkout", mode: StoryMode.statement },
];
