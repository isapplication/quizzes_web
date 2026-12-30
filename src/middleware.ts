import { NextRequest, NextResponse } from "next/server";

/**
 * A strict Content Security Policy on every page. Each tab keeps its session key in sessionStorage, which any
 * script on the page could read, so only IS Quiz's own scripts may run: each response gets a fresh nonce,
 * which Next.js puts on its scripts. Live games may connect to the game servers in ISQUIZ_CSP_CONNECT (the
 * same site in production).
 *
 * The LMS (LTI 1.3) pages differ: /lti/opening is where a launch lands, often inside the LMS's frame, and
 * /signin-error is where a refused launch lands, so any https site may frame them (one only offers a link that opens
 * IS Quiz in its own tab, the other only explains the problem); /lti/pick posts the signed answer back to the LMS's
 * return address, so its forms may go to any https site.
 *
 * The class simulator (/dev/class-simulator, which only works where the API allows dev tools) shows each
 * simulated student's /play/sim in a frame: that one page may frame this site's own pages, and /play/sim may be
 * framed by them only. Every other page keeps frame-ancestors 'none'.
 */
export function middleware(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const dev = process.env.NODE_ENV === "development";
  const connect = (process.env.ISQUIZ_CSP_CONNECT ?? "").split(/[\s,]+/).filter(Boolean);
  if (dev) connect.push("http://localhost:*", "ws://localhost:*");
  const path = request.nextUrl.pathname.replace(/\/+$/, "");
  const lmsHosts = dev ? "https: http://localhost:*" : "https:";
  const frameAncestors =
    path === "/lti/opening" || path === "/signin-error" ? lmsHosts : path === "/play/sim" ? "'self'" : "'none'";
  // A teacher's self-test page shows its test students the same way, each /play/sim in a frame.
  const frameSrc = (path === "/dev/class-simulator" || /^\/teacher\/host\/[^/]+\/test$/.test(path) ? "'self' " : "") + "https://www.youtube-nocookie.com";
  const formAction = path === "/lti/pick" ? "'self' " + lmsHosts : "'self'";
  const policy = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    // A recording a student has just made plays from the browser's own memory (blob:) before it is sent.
    "media-src 'self' blob:",
    // A slide's video (part 2g): YouTube's privacy-enhanced player only, never another site.
    `frame-src ${frameSrc}`,
    `connect-src 'self' ${connect.join(" ")}`.trim(),
    `form-action ${formAction}`,
    `frame-ancestors ${frameAncestors}`,
    "base-uri 'self'",
    "object-src 'none'",
    // Two workers: the PDF reader's, from our own site (a document becoming the pages of a story), and the live game
    // connection's timer, which CometD makes in the page itself (blob:). Without it a class screen in a background tab
    // loses its game. On every page, because a page opened by a link inside the app keeps the first page's policy.
    "worker-src 'self' blob:",
  ].join("; ");

  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  // A student's profile page is never kept by a browser or a proxy.
  if (/^\/profile(\/|$)/.test(path)) response.headers.set("Cache-Control", "no-store");
  return response;
}

export const config = {
  // Pages only: not the Quiz API paths the web app forwards, nor Next.js's own files, nor the PDF reader's, which carry
  // a stricter policy of their own (app/pdf-reader).
  matcher: [
    {
      source: "/((?!api/|\\.well-known/|pdf-reader/|_next/static|_next/image|icon.svg|favicon.ico).*)",
      missing: [{ type: "header", key: "next-router-prefetch" }, { type: "header", key: "purpose", value: "prefetch" }],
    },
  ],
};
