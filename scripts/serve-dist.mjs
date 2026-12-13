import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import process from "node:process";

const defaultRoot = fileURLToPath(new URL("../dist", import.meta.url));
const defaultBase = "/markit/";

const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".woff2": "font/woff2",
};

function isFile(path) {
  return stat(path)
    .then((details) => details.isFile())
    .catch(() => false);
}

async function sendFile(response, path, status = 200) {
  const body = await readFile(path);
  response.writeHead(status, {
    "Content-Type": contentTypes[extname(path)] ?? "application/octet-stream",
    "Content-Length": body.byteLength,
    "Cache-Control": "no-store",
  });
  response.end(body);
}

async function sendNotFound(response) {
  const fallback = resolve(defaultRoot, "404.html");

  if (await isFile(fallback)) {
    await sendFile(response, fallback, 404);
    return;
  }

  response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
  response.end("Not found");
}

export function createPagesServer({
  root = defaultRoot,
  base = defaultBase,
} = {}) {
  const rootPath = resolve(root);

  return createServer(async (request, response) => {
    try {
      if (request.method !== "GET" && request.method !== "HEAD") {
        response.writeHead(405, { Allow: "GET, HEAD" });
        response.end();
        return;
      }

      const requestUrl = new URL(request.url ?? "/", "http://localhost");
      const pathname = decodeURIComponent(requestUrl.pathname);

      if (pathname === base.slice(0, -1)) {
        response.writeHead(308, { Location: `${base}${requestUrl.search}` });
        response.end();
        return;
      }

      if (!pathname.startsWith(base)) {
        response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        response.end("Not found");
        return;
      }

      const relativePath = pathname.slice(base.length) || "index.html";
      const filePath = resolve(rootPath, relativePath);

      if (filePath !== rootPath && !filePath.startsWith(`${rootPath}${sep}`)) {
        response.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
        response.end("Forbidden");
        return;
      }

      if (await isFile(filePath)) {
        await sendFile(response, filePath);
        return;
      }

      const directoryIndex = resolve(filePath, "index.html");
      if (await isFile(directoryIndex)) {
        await sendFile(response, directoryIndex);
        return;
      }

      await sendNotFound(response);
    } catch (error) {
      console.error(error);
      response.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Internal server error");
    }
  });
}

const isDirectRun =
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (isDirectRun) {
  const portArg = process.argv.findIndex((value) => value === "--port");
  const port = portArg >= 0 ? Number(process.argv[portArg + 1]) : 4173;
  const server = createPagesServer();

  server.listen(port, "127.0.0.1", () => {
    console.log(`Serving dist/ at http://127.0.0.1:${port}${defaultBase}`);
  });
}
