import { RouteMiddleware } from "rwsdk/router";

// Security headers for every response. Guest-only, so there are no auth cookies to
// protect beyond the cart id (already HTTP-only). The CSP is tight: scripts are
// self + per-request nonce; styles allow inline (React style props + injected CSS)
// and Google Fonts; workers allow blob: for troika/three SDF text; nothing else.
export const setCommonHeaders =
  (): RouteMiddleware =>
  ({ response, rw: { nonce } }) => {
    if (!import.meta.env.VITE_IS_DEV_SERVER) {
      response.headers.set(
        "Strict-Transport-Security",
        "max-age=63072000; includeSubDomains; preload",
      );
    }
    response.headers.set("X-Content-Type-Options", "nosniff");
    response.headers.set("Referrer-Policy", "no-referrer");
    response.headers.set(
      "Permissions-Policy",
      "geolocation=(), microphone=(), camera=()",
    );
    response.headers.set(
      "Content-Security-Policy",
      [
        `default-src 'self'`,
        `script-src 'self' 'unsafe-eval' 'nonce-${nonce}'`,
        `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com`,
        `font-src 'self' https://fonts.gstatic.com`,
        `img-src 'self' data:`,
        `worker-src 'self' blob:`,
        `connect-src 'self'`,
        `frame-ancestors 'self'`,
        `object-src 'none'`,
      ].join("; "),
    );
  };
