// Shared SDK-failure → CommerceError translation for the Medusa adapters. The
// js-sdk throws a FetchError carrying an HTTP status; we turn that into the right
// value so nothing thrown ever escapes the ring. 4xx the buyer can act on
// (bad request / conflict / unprocessable) → UserError; 404 → NotFound;
// everything else (5xx, network) → Unavailable.
import { CommerceError } from "@kernel/model";

export const messageOf = (e: unknown): string => (e instanceof Error ? e.message : String(e));

/** HTTP status the Medusa js-sdk attaches to a thrown FetchError, if any. */
export const statusOf = (e: unknown): number | undefined => {
  const s = (e as { status?: unknown }).status;
  return typeof s === "number" ? s : undefined;
};

export const translate = (e: unknown): CommerceError => {
  const status = statusOf(e);
  if (status === 404) return CommerceError.notFound(messageOf(e));
  if (status === 400 || status === 409 || status === 422)
    return CommerceError.userError(messageOf(e));
  return CommerceError.unavailable(messageOf(e));
};
