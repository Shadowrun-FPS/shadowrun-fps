/**
 * Security headers for every response.
 *
 * next.config.js applies these as static `headers()`, so pages and cached
 * responses do not run any code to get them. Plain CommonJS because the Next
 * config loads this file directly.
 */

const CONTENT_SECURITY_POLICY = {
  "default-src": ["'self'"],
  "script-src": [
    "'self'",
    "'unsafe-eval'",
    "'unsafe-inline'",
    "https://va.vercel-scripts.com",
    "https://vercel.live",
  ],
  "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
  "font-src": ["'self'", "https://fonts.gstatic.com"],
  "img-src": ["'self'", "data:", "https:", "blob:"],
  "media-src": [
    "'self'",
    "https://www.youtube.com",
    "https://youtube.com",
    "https://www.youtube-nocookie.com",
  ],
  "frame-src": [
    "'self'",
    "https://www.youtube.com",
    "https://youtube.com",
    "https://www.youtube-nocookie.com",
    "https://player.twitch.tv",
    "https://vercel.live",
  ],
  "connect-src": [
    "'self'",
    "https://discord.com",
    "https://api.discord.com",
    "https://playertracker-production.up.railway.app",
    "https://vitals.vercel-insights.com",
    "https://downloads.shadowrunfps.com",
    "wss:",
  ],
  "object-src": ["'none'"],
  "base-uri": ["'self'"],
  "form-action": ["'self'"],
  "frame-ancestors": ["'none'"],
};

const PERMISSIONS_POLICY = [
  "camera=()",
  "microphone=()",
  "geolocation=()",
  "payment=()",
  "usb=()",
  "bluetooth=()",
  "magnetometer=()",
  "gyroscope=()",
  "accelerometer=()",
  "picture-in-picture=()",
].join(", ");

function contentSecurityPolicy() {
  return Object.entries(CONTENT_SECURITY_POLICY)
    .map(([directive, sources]) => `${directive} ${sources.join(" ")}`)
    .join("; ");
}

function securityHeaders({ production } = {}) {
  const headers = [
    { key: "Content-Security-Policy", value: contentSecurityPolicy() },
    { key: "X-DNS-Prefetch-Control", value: "off" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "origin-when-cross-origin" },
    { key: "X-XSS-Protection", value: "1; mode=block" },
    { key: "Permissions-Policy", value: PERMISSIONS_POLICY },
  ];
  if (production) {
    headers.push({
      key: "Strict-Transport-Security",
      value: "max-age=31536000; includeSubDomains; preload",
    });
  }
  return headers;
}

module.exports = { securityHeaders };
