import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync, mkdirSync, watch, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const tmp = mkdtempSync(join(tmpdir(), "patched bun-"));
const dest = join(tmp, "run");
const src = join(tmp, "src");
const suffix = process.platform === "win32" ? ".exe" : "";
const jit = join(dest, "jit" + suffix);
const aot = join(dest, "aot" + suffix);
const trimmed = join(dest, "trimmed" + suffix);
const shared = join(dest, "shared");
const bun = process.execPath;

function run(...cmd) {
  const child = Bun.spawnSync(cmd, { cwd: dest, timeout: 60000 });
  assert.equal(child.exitCode, 0, cmd.join(" ") + "\n" + child.stderr.toString());
  return child.stdout.toString().trim();
}

async function verifyIPC() {
  const child = Bun.spawn([bun, "-e", 'process.once("message", n => { process.send(n * 2); process.disconnect() }); process.send("ready")'], {
    cwd: dest,
    ipc(message, proc) { if (message === "ready") proc.send(21); else response = message; },
  });
  let response;
  const timeout = setTimeout(() => child.kill(), 10000);
  try {
    assert.equal(await child.exited, 0);
    assert.equal(response, 42);
  } finally {
    clearTimeout(timeout);
  }
}

async function verifyWatch() {
  const file = join(dest, "edit.txt");
  writeFileSync(file, "initial");
  const watcher = watch(dest);
  try {
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error("missed edit")), 5000);
      watcher.on("change", (_, name) => {
        if (name === "edit.txt") {
          clearTimeout(timeout);
          resolve();
        }
      });
      watcher.on("error", reject);
      writeFileSync(file, "changed");
    });
  } finally {
    watcher.close();
  }
}

try {
  mkdirSync(dest);
  mkdirSync(src);
  await verifyIPC();
  await verifyWatch();
  console.log("IPC and file watching passed");
  const main = join(src, "main.ts");
  writeFileSync(join(src, "math.ts"), "export function twice(n: number): number { return n * 2 }");
  writeFileSync(main, 'import { twice } from "./math"; console.log("result", twice(21))');
  run(bun, "build", "--compile", main, "--outfile", jit);
  run(bun, "compile", main, "--outfile", aot);
  run(bun, "build", "--compile", "--aot", "--trim", main, "--outfile", trimmed);
  assert.ok(statSync(trimmed).size < statSync(aot).size, "trim should shrink this fixture");
  run(bun, "compile", "--no-compile-runtime", main, "--outfile", shared);
  rmSync(src, { recursive: true });
  assert.equal(run(jit), "result 42");
  assert.equal(run(trimmed), "result 42");
  assert.equal(run(aot), "result 42");
  assert.equal(run(bun, "--aot-program-file", shared), "result 42");
  console.log("JIT, AOT, trimmed AOT and runtime-free AOT passed on " + process.platform);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
