import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    include: ["tests/**/*.test.ts", "tests/**/*.lesson.test.ts"],
    // Lessons are hermetic: no network, no live backend, no GPU.
    // A network attempt inside a lesson is a bug in the lesson, not the runtime.
  },
  resolve: {
    alias: {
      "@kernel": r("./src/kernel"),
      "@ports": r("./src/ports"),
      "@adapters": r("./src/adapters"),
      "@app": r("./src/app"),
      "@design": r("./src/design"),
    },
  },
});
