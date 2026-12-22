import http from "node:http";
import https from "node:https";
import fs from "node:fs";
import path from "node:path";

const PORT = Number(process.env.PORT || 3000);
const ROOT = path.resolve("/app/dist");
const API = new URL(process.env.FINOS_API_URL || "http://api:8000");

// The session cookie is only marked Secure when the browser actually reached us
// over TLS. Behind a TLS-terminating proxy that means trusting the forwarded
// scheme header (set by the proxy, e.g. nginx), never a client-supplied one.
const TRUST_PROXY = process.env.TRUST_PROXY === "1";

function isSecureRequest(req) {
  if (req.socket.encrypted) return true;
  if (TRUST_PROXY && req.headers["x-forwarded-proto"] === "https") return true;
  return false;
}

// Geist currently loads from Google Fonts in index.html, which sends visitor
// IPs to Google. Self-host the fonts and set ALLOW_GOOGLE_FONTS=0 to tighten
// the CSP (script-src stays 'self' either way).
const ALLOW_GOOGLE_FONTS = process.env.ALLOW_GOOGLE_FONTS !== "0";

const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'" + (ALLOW_GOOGLE_FONTS ? " https://fonts.googleapis.com" : ""),
  "font-src 'self'" + (ALLOW_GOOGLE_FONTS ? " https://fonts.gstatic.com" : ""),
  "img-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const SECURITY_HEADERS = {
  "Content-Security-Policy": CSP,
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
};

const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

function proxy(req, res, pathname) {
  const upstreamPath =
    pathname.replace(/^\/api\/v1(?=\/|$)/, "/v1") + new URL(req.url, "http://local").search;

  const transport = API.protocol === "https:" ? https : http;
  const endToEndProto = TRUST_PROXY
    ? (req.headers["x-forwarded-proto"] || "http")
    : (req.socket.encrypted ? "https" : "http");

  const options = {
    hostname: API.hostname,
    port: API.port || (API.protocol === "https:" ? 443 : 80),
    method: req.method,
    path: upstreamPath,
    headers: {
      ...req.headers,
      host: API.host,
      "x-forwarded-host": req.headers.host,
      "x-forwarded-proto": endToEndProto,
      "x-forwarded-for": [
        req.headers["x-forwarded-for"],
        req.socket.remoteAddress,
      ].filter(Boolean).join(", "),
    },
  };

  // API responses carry account data and session state: never let a browser
  // or intermediate cache keep them.
  res.setHeader("Cache-Control", "no-store");

  const upstream = transport.request(options, (response) => {
    const headers = { ...response.headers };

    // Keep authentication cookies scoped to this origin, and keep their
    // security attributes intact: Secure is preserved when the request arrived
    // over TLS, and SameSite is only filled in when the backend omitted it.
    if (headers["set-cookie"]) {
      const secure = isSecureRequest(req);
      headers["set-cookie"] = headers["set-cookie"].map((cookie) => {
        cookie = cookie.replace(/;\s*Domain=[^;]+/gi, "");

        if (!secure) {
          cookie = cookie.replace(/;\s*Secure/gi, "");
        }

        if (/^finos_session=/i.test(cookie)) {
          if (!/;\s*SameSite=/i.test(cookie)) {
            cookie += "; SameSite=Lax";
          }
          if (!/;\s*HttpOnly/i.test(cookie)) {
            cookie += "; HttpOnly";
          }
        }

        return cookie;
      });
    }

    res.writeHead(response.statusCode, {
      ...headers,
      ...SECURITY_HEADERS,
      "Cache-Control": "no-store",
    });
    response.pipe(res);
  });

  upstream.setTimeout(300000, () => {
    upstream.destroy(new Error("FinOS API timeout"));
  });

  upstream.on("error", (error) => {
    console.error("FinOS API error:", error.message);
    if (!res.headersSent) {
      res.writeHead(502, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "FinOS API unavailable" }));
    } else {
      res.destroy();
    }
  });

  req.pipe(upstream);
}

const server = http.createServer((req, res) => {
  let pathname;

  try {
    pathname = decodeURIComponent(new URL(req.url, "http://local").pathname);
  } catch {
    res.writeHead(400);
    return res.end("Bad request");
  }

  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    res.setHeader(name, value);
  }

  if (pathname === "/healthz") {
    res.writeHead(200, { "Content-Type": "text/plain" });
    return res.end("ok\n");
  }

  if (
    pathname === "/api/v1" ||
    pathname.startsWith("/api/v1/") ||
    pathname === "/v1" ||
    pathname.startsWith("/v1/") ||
    pathname === "/health"
  ) {
    return proxy(req, res, pathname);
  }

  const file = path.resolve(ROOT, "." + pathname);

  if (file !== ROOT && !file.startsWith(ROOT + path.sep)) {
    res.writeHead(403);
    return res.end("Forbidden");
  }

  let target = file;

  if (fs.existsSync(target) && fs.statSync(target).isDirectory()) {
    target = path.join(target, "index.html");
  }

  if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
    target = path.join(ROOT, "index.html");
  }

  const ext = path.extname(target);

  res.writeHead(200, {
    "Content-Type": mime[ext] || "application/octet-stream",
    "Cache-Control": ext === ".html"
      ? "no-cache"
      : ext === ".js" || ext === ".css" || ext === ".woff2"
        ? "public, max-age=31536000, immutable"
        : "public, max-age=3600",
  });

  if (req.method === "HEAD") return res.end();

  const stream = fs.createReadStream(target);
  stream.on("error", (err) => {
    console.error("Static file stream error:", err.message);
    if (!res.headersSent) {
      res.writeHead(500, { "Content-Type": "text/plain" });
      res.end("Internal server error");
    } else {
      res.destroy();
    }
  });
  stream.pipe(res);
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`FinSure-UI listening on ${PORT}`);
  console.log(`FinOS API: ${API.origin}`);
});
