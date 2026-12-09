// Native ES modules are shipped as written. Each deployment needs only this static tree.
import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
const root = dirname(dirname(fileURLToPath(import.meta.url)));
const dist = resolve(root, "dist");
const sources = new Set(await readdir(resolve(root, "src")));
for (const module of [...sources].filter((name) => name.endsWith(".js"))) {
  execFileSync(process.execPath, ["--check", resolve(root, "src", module)], {
    stdio: "inherit",
  });
}
await mkdir(dist, { recursive: true });
await Promise.all(
  ["public", "src"].map((dir) =>
    cp(resolve(root, dir), resolve(dist, dir), { recursive: true }),
  ),
);
// A rebuild must also retire runtime files removed from source.
for (const entry of await readdir(resolve(dist, "src"), { withFileTypes: true })) {
  if (entry.isFile() && !sources.has(entry.name))
    await rm(resolve(dist, "src", entry.name));
}
let html = await readFile(resolve(root, "index.html"), "utf8");
if (process.env.SITE_URL) {
  const site = new URL(process.env.SITE_URL);
  if (!["http:", "https:"].includes(site.protocol))
    throw new Error("SITE_URL must be an http(s) directory URL.");
  if (!site.pathname.endsWith("/")) site.pathname += "/";
  const escape = (str) =>
    str
      .replaceAll("&", "&amp;")
      .replaceAll('"', "&quot;")
      .replaceAll("<", "&lt;");
  html = html.replace(
    'content="./public/assets/ignite-cover.jpg"',
    'content="' +
      escape(new URL("public/assets/ignite-cover.jpg", site).href) +
      '"',
  );
  html = html.replace(
    "</head>",
    '  <link rel="canonical" href="' +
      escape(site.href) +
      '">\n  <meta property="og:url" content="' +
      escape(site.href) +
      '">\n</head>',
  );
}
await writeFile(resolve(dist, "index.html"), html);
await mkdir(resolve(dist, "public/licenses"), { recursive: true });
await cp(
  resolve(root, "docs/Cormorant-Garamond-OFL.txt"),
  resolve(dist, "public/licenses/Cormorant-Garamond-OFL.txt"),
);
await cp(
  resolve(root, "docs/ASSETS.md"),
  resolve(dist, "public/licenses/ASSETS.txt"),
);
console.log("Production build ready in dist/");
