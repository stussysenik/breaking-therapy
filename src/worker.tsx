// The Cloudflare Worker entry — the one place the framework runtime meets the
// framework-agnostic onion. It maps the route table (src/app/routes.ts) to server
// components, injecting the CommercePort so pages stay pure. The fixture adapter
// backs local dev and the public demo; COMMERCE=medusa swaps in the real backend.
import { render, route } from "rwsdk/router";
import { defineApp } from "rwsdk/worker";

import { Document } from "@/app/document";
import { setCommonHeaders } from "@/app/headers";
import { fixtureCommerce } from "@/app/data";
import type { CommercePort } from "@ports/commerce";
import { HomePage } from "@/app/pages/HomePage";
import { DropsPage } from "@/app/pages/DropsPage";
import { TeePage } from "@/app/pages/TeePage";

export type AppContext = {
  commerce: CommercePort;
};

// One in-memory fixture per isolate so guest carts persist across requests in dev.
const fixture = fixtureCommerce();

export default defineApp<AppContext>([
  setCommonHeaders(),
  ({ ctx }) => {
    ctx.commerce = fixture;
  },
  render(Document, [
    route("/", () => <HomePage />),
    route("/drops", ({ ctx }) => <DropsPage commerce={ctx.commerce} />),
    route("/tees/:handle", ({ ctx, params }) => (
      <TeePage commerce={ctx.commerce} handle={params.handle} />
    )),
  ]),
]);
