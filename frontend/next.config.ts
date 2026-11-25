import type { NextConfig } from "next";
import path from "path";

// Origins the browser is allowed to talk to. Built from environment so the same
// config works in development, preview and production without editing code.
const supabaseOrigin = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").origin;
  } catch {
    return "";
  }
})();

const backendOrigin = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_BACKEND_URL ?? "").origin;
  } catch {
    return "";
  }
})();

// Supabase Realtime and Storage resumable uploads use WebSockets.
const supabaseSocket = supabaseOrigin.replace(/^https:/, "wss:").replace(/^http:/, "ws:");

const isDev = process.env.NODE_ENV === "development";

const connectSrc = [
  "'self'",
  supabaseOrigin,
  supabaseSocket,
  backendOrigin,
  isDev ? "ws://localhost:*" : "",
  isDev ? "http://localhost:*" : "",
]
  .filter(Boolean)
  .join(" ");

/**
 * Content Security Policy.
 *
 * Known limitation: script-src still needs 'unsafe-inline' because the Next.js
 * App Router emits inline hydration scripts, and this project does not run a
 * nonce-issuing middleware. Tightening that to a nonce-based policy is the next
 * step — until then the value here comes from the other directives, which are
 * strict: the page cannot be framed, cannot load plugins, cannot have its base
 * URL rewritten, and cannot post a form to a third-party origin.
 */
const csp = [
  `default-src 'self'`,
  `base-uri 'self'`,
  `object-src 'none'`,
  `frame-ancestors 'none'`,
  // YouTube embed is used on the homepage festival highlights section; checkout redirects to Stripe.
  `frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com`,
  `form-action 'self'`,
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  // Tailwind and the Google Fonts stylesheet both need inline/hosted styles.
  `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com`,
  `font-src 'self' data: https://fonts.gstatic.com`,
  // Campaign covers and portfolio images are user-supplied URLs from Supabase
  // Storage and elsewhere, so https: is allowed for images only.
  `img-src 'self' data: blob: https:`,
  `media-src 'self' https:`,
  `connect-src ${connectSrc}`,
  `worker-src 'self' blob:`,
  `manifest-src 'self'`,
  `upgrade-insecure-requests`,
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  // Force HTTPS for two years, including subdomains.
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  // Belt-and-braces alongside frame-ancestors, for older browsers.
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // The platform needs none of these device APIs.
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  },
  { key: "X-DNS-Prefetch-Control", value: "on" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  turbopack: {
    root: path.resolve(__dirname),
  },
  // Do not advertise the framework to attackers scanning for version-specific bugs.
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      {
        // Signed-in areas must never be cached by a shared proxy or indexed.
        source: "/(creator|admin|dashboard|checkout)/:path*",
        headers: [
          { key: "Cache-Control", value: "no-store, max-age=0, must-revalidate" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
};

export default nextConfig;
