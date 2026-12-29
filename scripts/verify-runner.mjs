import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const cwd = mkdtempSync(join(tmpdir(), "runner checks "));
const write = (file, body) => writeFileSync(join(cwd, file), body);
function run(args, status = 0) {
  const child = Bun.spawnSync([process.execPath, ...args], {
    cwd,
    timeout: 15000,
  });
  const output = child.stdout.toString() + child.stderr.toString();
  assert.equal(child.exitCode, status, output);
  return output;
}
try {
  write(
    "package.json",
    JSON.stringify({
      scripts: { check: "echo script-chosen", shell: "echo one && echo two" },
    }),
  );
  write("tsconfig.json", '{"files":["valid.ts"]}');
  write("valid.ts", "export const value: number = 42;");
  assert.match(run(["run", "check"]), /script-chosen/);
  assert.doesNotMatch(run(["check", "--no-script"]), /script-chosen/);
  assert.match(run(["run", "shell"]), /one\s+two/);
  assert.match(
    run(["-e", "await new Promise(() => {})"], 13),
    /unsettled top-level await/,
  );
  write("value.ts", 'export const name = "real";');
  write(
    "a.test.ts",
    `
    import { test, expect, vi } from "bun:test";
    import { name } from "./value";
    vi.mock("./value", () => ({name:"mock"}));
    test("mock and timer", () => {
      expect(name).toBe("mock");
      vi.useFakeTimers();
      try {
        let fired = false;
        setTimeout(() => fired = true, 10);
        vi.advanceTimersByTime(10);
        expect(fired).toBe(true);
      } finally { vi.useRealTimers(); }
      expect({name}).toMatchSnapshot();
    });
  `,
  );
  write(
    "b.test.ts",
    `
    import { test, expect } from "bun:test";
    import { name } from "./value";
    test("real module", async () => {
      expect(name).toBe("real");
      await expect(Promise.reject(Error("expected"))).rejects.toThrow("expected");
    });
  `,
  );
  const args = ["test", "--isolate", "./a.test.ts", "./b.test.ts"];
  run([...args, "--update-snapshots"]);
  assert.match(run(args), /2 pass/);
  write(
    "negative.test.ts",
    `
    import { test, expect } from "bun:test";
    test("pending failure", () => {
      expect(Bun.sleep(5).then(() => 1)).resolves.toBe(2);
    });
  `,
  );
  assert.match(run(["test", "./negative.test.ts"], 1), /pending failure/);
  console.log(
    "Command selection, shell, top-level await, hoisting, isolation, timers, snapshots and pending failure passed",
  );
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
