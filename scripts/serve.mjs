// A loopback-only server for development and inspection of the static build.
import { createServer } from "node:http";
import { createReadStream, existsSync } from "node:fs";
import { stat } from "node:fs/promises";
import { dirname, extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
const args = process.argv.slice(2);
const project = dirname(dirname(fileURLToPath(import.meta.url)));
const root = args.includes("--dist") ? resolve(project, "dist") : project;
const portArg = args.indexOf("--port");
const port = Number(
  portArg >= 0 ? args[portArg + 1] : args.includes("--dist") ? 4188 : 5173,
);
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error("Pass a port from 1 through 65535.");
if (!existsSync(resolve(root, "index.html")))
  throw new Error("Build the project with npm run build first.");
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
};
const server = createServer(async (req, res) => {
  if (!["GET", "HEAD"].includes(req.method)) {
    res.writeHead(405, { Allow: "GET, HEAD" }).end();
    return;
  }
  try {
    const pathname = decodeURIComponent(
      new URL(req.url, "http://localhost").pathname,
    );
    const target = pathname === "/" ? "/index.html" : pathname;
    if (!/^\/(?:index\.html$|src\/|public\/)/.test(target))
      throw new Error("missing");
    const file = resolve(root, "." + target);
    if (!file.startsWith(root + sep) || !types[extname(file)])
      throw new Error("missing");
    const info = await stat(file);
    if (!info.isFile()) throw new Error("missing");
    res.writeHead(200, {
      "Content-Type": types[extname(file)],
      "Content-Length": info.size,
      "Cache-Control": "no-cache",
      "X-Content-Type-Options": "nosniff",
    });
    if (req.method === "HEAD") res.end();
    else
      createReadStream(file)
        .on("error", () => res.destroy())
        .pipe(res);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain" }).end("Not found");
  }
});
server.on("error", (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
server.listen(port, "127.0.0.1", () =>
  console.log("IGNITE · http://127.0.0.1:" + port + "/"),
);
