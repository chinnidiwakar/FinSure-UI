import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const PORT = Number(process.env.PORT || 3000);
const ROOT = path.resolve("/app/dist");
const API = new URL(process.env.FINOS_API_URL || "http://api:8000");

const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

function proxy(req, res, pathname) {
  const upstreamPath =
    pathname.replace(/^\/api\/v1(?=\/|$)/, "/v1") + new URL(req.url, "http://local").search;

  const transport = API.protocol === "https:" ? https : http;

  const options = {
    hostname: API.hostname,
    port: API.port || (API.protocol === "https:" ? 443 : 80),
    method: req.method,
    path: upstreamPath,
    headers: {
      ...req.headers,
      host: API.host,
      "x-forwarded-host": req.headers.host,
      "x-forwarded-proto": "http",
      "x-forwarded-for": [
        req.headers["x-forwarded-for"],
        req.socket.remoteAddress,
      ].filter(Boolean).join(", "),
    },
  };

  const upstream = transport.request(options, (response) => {
    const headers = { ...response.headers };

    // Keep authentication cookies scoped to the local UI origin.
    if (headers["set-cookie"]) {
      headers["set-cookie"] = headers["set-cookie"].map((cookie) => {
        cookie = cookie.replace(/;\s*Domain=[^;]+/gi, "");

        if (/^finos_session=/i.test(cookie)) {
          cookie = cookie.replace(/;\s*Secure/gi, "");
          if (!/;\s*SameSite=/i.test(cookie)) {
            cookie += "; SameSite=Lax";
          }
        }

        return cookie;
      });
    }

    res.writeHead(response.statusCode, headers);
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
      : ext === ".js" || ext === ".css"
        ? "public, max-age=31536000, immutable"
        : "public, max-age=3600",
  });

  if (req.method === "HEAD") return res.end();

  fs.createReadStream(target).pipe(res);
});

import https from "node:https";

server.listen(PORT, "0.0.0.0", () => {
  console.log(`FinSure-UI listening on ${PORT}`);
  console.log(`FinOS API: ${API.origin}`);
});