// The HTML shell for every route. Server-rendered. It wires the three global
// stylesheets (token vars → presentation layer → view transitions), sets the
// theme before first paint to avoid a flash, and mounts the client for RSC
// navigation + the ≤5 islands. No auth, no analytics, no third-party JS.
import { requestInfo } from "rwsdk/worker";
// Stylesheets are wired as real <link>s via Vite's `?url` (resolves in dev and
// build): a bare `import "./x.css"` in a server component isn't injected into the
// SSR document by rwsdk, so the page would ship unstyled. Order matters — token
// vars first, then the presentation layer that consumes them, then transitions.
import tokensHref from "@design/tokens.css?url";
import appHref from "./styles/app.css?url";
import transitionsHref from "./styles/view-transitions.css?url";

// Runs before paint: apply the saved theme (or the OS preference) so the page
// never flashes the wrong palette. Kept tiny and nonce-guarded for the CSP.
const THEME_INIT = `(function(){try{var t=localStorage.getItem('bt-theme');if(t==='light'||t==='dark'){document.documentElement.dataset.theme=t;}}catch(e){}})();`;

// Wires the masthead toggle: flip the effective theme, persist it. Vanilla so it
// stays off the client-island budget (chrome, not app state).
const THEME_TOGGLE = `(function(){var b=document.getElementById('theme-toggle');if(!b)return;b.addEventListener('click',function(){var d=document.documentElement,cur=d.dataset.theme,sys=matchMedia('(prefers-color-scheme: dark)').matches,eff=cur||(sys?'dark':'light'),next=eff==='dark'?'light':'dark';d.dataset.theme=next;try{localStorage.setItem('bt-theme',next);}catch(e){}});})();`;

export const Document: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { rw } = requestInfo;
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="color-scheme" content="light dark" />
        <meta
          name="theme-color"
          content="#f7f6f3"
          media="(prefers-color-scheme: light)"
        />
        <meta
          name="theme-color"
          content="#0f0f0e"
          media="(prefers-color-scheme: dark)"
        />
        <title>breaking therapy — break the pattern, not yourself</title>
        <meta
          name="description"
          content="Art-first, guest-only tee label for mental-health awareness. Topology-inspired parametric graphics, printed on demand worldwide."
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300..600;1,9..144,300..500&display=swap"
          precedence="first"
        />
        <link rel="stylesheet" href={tokensHref} precedence="tokens" />
        <link rel="stylesheet" href={appHref} precedence="app" />
        <link rel="stylesheet" href={transitionsHref} precedence="app" />
        <script nonce={rw.nonce} dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
      </head>
      <body>
        <header className="masthead">
          <a className="masthead__mark" href="/">
            breaking therapy
          </a>
          <nav className="masthead__nav">
            <a className="masthead__link" href="/drops">
              drops
            </a>
            <button
              type="button"
              id="theme-toggle"
              className="theme-toggle"
              aria-label="Toggle light or dark theme"
            >
              <span className="theme-toggle__to-dark">dark</span>
              <span className="theme-toggle__to-light">light</span>
            </button>
          </nav>
        </header>
        {children}
        <script nonce={rw.nonce} dangerouslySetInnerHTML={{ __html: THEME_TOGGLE }} />
        <script nonce={rw.nonce}>import("/src/client.tsx")</script>
      </body>
    </html>
  );
};
