import http from "node:http";
import https from "node:https";
import { readFile } from "node:fs/promises";
import { X509Certificate } from "node:crypto";
import { isIP } from "node:net";
import { pathToFileURL } from "node:url";
import { createSessions } from "./sessions.mjs";

const desktopOrigin = "http://127.0.0.1:17301";
const root = new URL("../dist/", import.meta.url);
const themeTokens = JSON.parse((await readFile(new URL("../src/design/draft-tokens.json", import.meta.url), "utf8")).replace(/^\uFEFF/, ""));
const mobileTheme = Object.entries({ ...themeTokens.themes[themeTokens.base], ...themeTokens.colors })
  .filter(([, value]) => typeof value === "string" && value.startsWith("#"))
  .map(([name, value]) => `--d-${name}:${value}`).join(";");
const mobileFiles = {
  "/": ["mobile.html", "text/html; charset=utf-8"],
  "/mobile.css": ["mobile.css", "text/css; charset=utf-8"],
  "/mobile.mjs": ["mobile.mjs", "text/javascript; charset=utf-8"],
};

function result(response, status, data) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  response.end(data === undefined ? "" : JSON.stringify(data));
}

async function body(request) {
  if (request.headers["content-type"] !== "application/json") throw new Error("content-type");
  let value = "";
  for await (const chunk of request) {
    value += chunk;
    if (Buffer.byteLength(value) > 4096) throw new Error("body size");
  }
  return JSON.parse(value);
}

export function handlers(sessions, mobileOrigin) {
  const wrap = (origin, mobile, route) => async (request, response) => {
    response.setHeader("Cache-Control", "no-store");
    response.setHeader("Referrer-Policy", "no-referrer");
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("Content-Security-Policy", "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data: https://ddragon.leagueoflegends.com; connect-src 'self' https://ddragon.leagueoflegends.com; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
    if (mobile) response.setHeader("Strict-Transport-Security", "max-age=86400");
    if (request.headers.host !== new URL(origin).host ||
        (request.method === "POST" && request.headers.origin !== origin)) return result(response, 403);
    const auth = request.headers.authorization?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
    try { await route(request, response, auth); }
    catch {
      if (!response.headersSent) result(response, 400);
      else response.end();
    }
  };

  return {
    desktop: wrap(desktopOrigin, false, async (request, response, auth) => {
      if (request.method === "POST" && request.url.startsWith("/desktop/")) {
        if (!sessions.authorizeAdmin(auth)) return result(response, 401);
        const data = await body(request);
        switch (request.url) {
          case "/desktop/snapshot": return result(response, sessions.update(data) ? 200 : 409, {});
          case "/desktop/issue": return result(response, 200, sessions.issue());
          case "/desktop/status": return result(response, 200, sessions.status());
          case "/desktop/revoke": sessions.revoke(); return result(response, 200, {});
          default: return result(response, 404);
        }
      }
      const path = request.url.split("?")[0];
      if (request.method !== "GET" || !/^\/(?:logo\.png|assets\/[A-Za-z0-9_.-]+)?$/.test(path)) return result(response, 404);
      const name = path === "/" ? "index.html" : path.slice(1);
      const content = await readFile(new URL(name, root));
      const types = { html: "text/html", css: "text/css", js: "text/javascript", png: "image/png" };
      response.writeHead(200, { "Content-Type": types[name.split(".").at(-1)] ?? "application/octet-stream" });
      response.end(content);
    }),
    mobile: wrap(mobileOrigin, true, async (request, response, auth) => {
      if (request.method === "POST" && request.url === "/api/redeem") {
        const session = sessions.redeem(auth);
        return result(response, session ? 200 : 401, session);
      }
      if (request.method === "GET" && request.url === "/api/state") {
        const snapshot = sessions.read(auth);
        return result(response, snapshot === undefined ? 401 : 200, snapshot === undefined ? { reason: sessions.deniedReason(auth) } : snapshot);
      }
      if (request.method !== "GET" || !Object.hasOwn(mobileFiles, request.url)) return result(response, 404);
      const [name, type] = mobileFiles[request.url];
      const content = await readFile(new URL(name, import.meta.url));
      response.writeHead(200, { "Content-Type": type });
      response.end(request.url === "/mobile.css" ? `:root{${mobileTheme}}${content}` : content);
    }),
  };
}

async function start() {
  const { DRAFT_MOBILE_ORIGIN, DRAFT_TLS_CERT, DRAFT_TLS_KEY, DRAFT_MOBILE_BIND } = process.env;
  if (!DRAFT_MOBILE_ORIGIN || !DRAFT_TLS_CERT || !DRAFT_TLS_KEY || !DRAFT_MOBILE_BIND) {
    throw new Error("Set DRAFT_MOBILE_ORIGIN, DRAFT_TLS_CERT, DRAFT_TLS_KEY and DRAFT_MOBILE_BIND. See README.");
  }
  const origin = new URL(DRAFT_MOBILE_ORIGIN);
  if (origin.protocol !== "https:" || origin.origin !== DRAFT_MOBILE_ORIGIN) throw new Error("Use a canonical HTTPS origin.");
  const [cert, key] = await Promise.all([readFile(DRAFT_TLS_CERT), readFile(DRAFT_TLS_KEY)]);
  const leaf = new X509Certificate(cert);
  const host = origin.hostname.replace(/^\[|\]$/g, "");
  const hostMatch = isIP(host) ? leaf.checkIP(host) : leaf.checkHost(host);
  if (!hostMatch || Date.now() < Date.parse(leaf.validFrom) || Date.now() >= Date.parse(leaf.validTo)) {
    throw new Error("TLS certificate does not match the mobile origin or its validity window.");
  }
  const sessions = createSessions(origin.origin);
  const routes = handlers(sessions, origin.origin);
  const mobile = https.createServer({ cert, key, minVersion: "TLSv1.2", requestTimeout: 5000 }, routes.mobile);
  const desktop = http.createServer({ requestTimeout: 5000 }, routes.desktop);
  const listen = (server, port, address) => new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, address, resolve);
  });
  await readFile(new URL("index.html", root));
  try {
    await listen(mobile, Number(origin.port || 443), DRAFT_MOBILE_BIND);
    await listen(desktop, 17301, "127.0.0.1");
    console.log("Open this private Desktop URL on the host machine:");
    console.log(desktopOrigin + "/#desktop=" + sessions.admin);
  } catch (error) {
    mobile.close();
    desktop.close();
    throw error;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await start();
}
