import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = fileURLToPath(new URL("../", import.meta.url));

test("a rebuild retires removed runtime files and ships the approved candle photographs", async (t) => {
  const project = await mkdtemp(join(tmpdir(), "ignite-build-"));
  t.after(() => rm(project, { recursive: true, force: true }));
  for (const name of ["package.json", "index.html", "src", "public", "docs", "scripts"]) {
    await cp(join(root, name), join(project, name), { recursive: true });
  }
  const dist = join(project, "dist");
  await mkdir(join(dist, "src"), { recursive: true });
  await writeFile(join(dist, "src/obsolete-module.js"), "// retired module");
  execFileSync(process.execPath, ["scripts/build.mjs"], { cwd: project });

  const shipped = (await readdir(join(dist, "src"))).sort();
  assert.deepEqual(shipped, (await readdir(join(project, "src"))).sort());
  assert.deepEqual(shipped, [
    "airflow.js",
    "breath.js",
    "camera.js",
    "experience.js",
    "flame.js",
    "main.js",
    "match.js",
    "sound.js",
    "style.css",
  ]);
  for (const [asset, expected] of [
    ["beeswax.webp", "230390febc40611c1aa1f5526e0e2e7d07a93176b28b9f2d326d49350e69687e"],
    ["beeswax-small.webp", "003ad4dfbcaadb8abdc2b7d6ba6bc13e5d07626e4f84553aaa715ec2645bb147"],
  ]) {
    const bytes = await readFile(join(dist, "public/assets", asset));
    assert.equal(createHash("sha256").update(bytes).digest("hex"), expected, asset);
  }
});
