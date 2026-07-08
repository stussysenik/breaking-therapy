// Storytelling mode — exactly one narrative posture per route. A kind-tagged
// union so every consumer matches it exhaustively (adding a mode breaks each
// match site at compile time).
import { assertNever } from "../core/assert";

export type StoryMode =
  | { readonly kind: "statement" } // one message, centered, art-first (home, tee, 404)
  | { readonly kind: "scroll" } // long-form vertical narrative
  | { readonly kind: "gallery" }; // forced-aspect grid of works (the drop)

export const StoryMode = {
  statement: { kind: "statement" } as StoryMode,
  scroll: { kind: "scroll" } as StoryMode,
  gallery: { kind: "gallery" } as StoryMode,
} as const;

/** Stable layout name per mode — the single source deciding the page skeleton. */
export function layoutName(mode: StoryMode): "single" | "flow" | "grid" {
  switch (mode.kind) {
    case "statement":
      return "single";
    case "scroll":
      return "flow";
    case "gallery":
      return "grid";
    default:
      return assertNever(mode);
  }
}
