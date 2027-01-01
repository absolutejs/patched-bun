// Optional online probe. All application test fixtures are disposable.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const cwd = mkdtempSync(join(tmpdir(), "native addons "));
function run(...args) {
  const child = Bun.spawnSync([process.execPath, ...args], {
    cwd,
    timeout: 120000,
  });
  assert.equal(child.exitCode, 0, child.stderr.toString());
  process.stdout.write(child.stdout);
}
try {
  writeFileSync(
    join(cwd, "package.json"),
    JSON.stringify({
      private: true,
      dependencies: { sharp: "0.35.3", lightningcss: "1.33.0" },
    }),
  );
  run("install", "--ignore-scripts");
  // Exit the child before removing the loaded DLLs on Windows.
  writeFileSync(
    join(cwd, "test.mjs"),
    `
    import assert from "node:assert/strict";
    import sharp from "sharp";
    import { transform } from "lightningcss";
    const png = await sharp({
      create: { width: 3, height: 2, channels: 3, background: "#0070ff" },
    }).png().toBuffer();
    const { width, height } = await sharp(png).metadata();
    assert.deepEqual([width, height], [3, 2]);
    const { code } = transform({ filename: "page.css", code: Buffer.from("p { color: red; }"), minify: true });
    assert.equal(code.toString(), "p{color:red}");
    console.log("sharp and lightningcss passed on", process.platform, process.arch);
  `,
  );
  run("test.mjs");
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
