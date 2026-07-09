import { defineConfig } from "vite";
import { redwood } from "rwsdk/vite";
import { cloudflare } from "@cloudflare/vite-plugin";
import { fileURLToPath } from "node:url";

// Path aliases mirror tsconfig `paths` so the worker/client bundles resolve the
// onion layers the same way `tsc` and Vitest do. Vite does not read tsconfig
// paths on its own, so they are declared here explicitly.
const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@kernel": r("./src/kernel"),
      "@ports": r("./src/ports"),
      "@adapters": r("./src/adapters"),
      "@app": r("./src/app"),
      "@design": r("./src/design"),
      "@": r("./src"),
    },
  },
  plugins: [
    cloudflare({
      viteEnvironment: { name: "worker" },
    }),
    redwood(),
  ],
});
