const out = new Bun.Transpiler({ loader: "tsx", reactFastRefresh: true }).transformSync(
  "import { useState } from \"react\"; export function App() { const [n] = useState(0); return <h1>{n}</h1>; }");
if (!out.includes("$RefreshReg$") || !out.includes("$RefreshSig$")) { console.error(out); throw new Error("no refresh registrations"); }
const off = new Bun.Transpiler({ loader: "tsx" }).transformSync("export function App() { return <h1/>; }");
if (off.includes("$RefreshReg$")) throw new Error("refresh injected without the option");
const ts = new Bun.Transpiler({ loader: "ts", reactFastRefresh: true }).transformSync("export const a = 1;");
if (ts.includes("$RefreshReg$")) throw new Error("refresh injected for a non-JSX loader");
if (Bun.version !== process.env.PATCHED_VERSION) throw new Error("version " + Bun.version);
const revision = Bun.spawnSync([process.execPath, "--revision"]).stdout.toString().trim();
if (!revision.startsWith(Bun.version + ".")) throw new Error("revision identity " + revision);
if (Bun.spawnSync([process.execPath, "--version"]).stdout.toString().trim() !== Bun.version) throw new Error("CLI version differs");
if (revision.includes("canary")) throw new Error("canary build (Bun release builds pass --canary=off): " + revision);
console.log("reactFastRefresh ok on " + process.platform + "-" + process.arch);
const mapped = new Bun.Transpiler({ loader: "ts", sourcemap: "inline" }).transformSync("export const a: number = 1;\nexport const b = a;\n");
const footer = typeof mapped === "string" ? mapped.match(/\/\/# sourceMappingURL=data:application\/json;base64,([A-Za-z0-9+\/=]+)\s*$/) : null;
if (!footer) throw new Error("sourcemap: inline did not append a source map");
const inlineMap = JSON.parse(Buffer.from(footer[1], "base64").toString());
if (inlineMap.version !== 3 || typeof inlineMap.mappings !== "string" || inlineMap.mappings.length === 0) throw new Error("sourcemap: inline map is not a v3 map with mappings");
const external = new Bun.Transpiler({ loader: "ts", sourcemap: "external" }).transformSync("export const a: number = 1;");
if (typeof external !== "object" || typeof external.code !== "string" || external.code.includes("sourceMappingURL") || JSON.parse(external.map).version !== 3) throw new Error("sourcemap: external did not return { code, map }");
const linked = await new Bun.Transpiler({ loader: "ts", sourcemap: "linked" }).transform("export const a: number = 1;");
if (typeof linked !== "object" || !linked.code.includes("sourceMappingURL=") || JSON.parse(linked.map).version !== 3) throw new Error("missing linked sourcemap");
if (typeof new Bun.Transpiler({ loader: "ts" }).transformSync("export const a = 1;") !== "string") throw new Error("transformSync without sourcemap must return a string");
console.log("transpiler sourcemap ok on " + process.platform + "-" + process.arch);
const { lockdown } = await import("bun:jsc");
let outside = "allowed"; try { lockdown(); } catch (error) { outside = error.message; }
if (outside !== "lockdown() can only be called inside a Worker" || typeof Bun !== "object") throw new Error("lockdown outside a Worker: " + outside);
const workerSource = `import { lockdown } from "bun:jsc"; lockdown(); postMessage({ bun: (0, eval)("typeof Bun"), fn: new Function("return typeof Bun")(), realm: typeof ShadowRealm, load: await import("node:child_process").then(() => "loaded", (error) => error.message) });`;
const worker = new Worker(URL.createObjectURL(new Blob([workerSource], { type: "application/javascript" })));
const locked = await new Promise((resolve, reject) => { worker.onmessage = (event) => resolve(event.data); worker.onerror = reject; });
worker.terminate();
if (JSON.stringify(locked) !== JSON.stringify({ bun: "undefined", fn: "undefined", realm: "undefined", load: "import() is disabled in this realm by lockdown()" })) throw new Error("lockdown did not hold: " + JSON.stringify(locked));
console.log("lockdown ok on " + process.platform + "-" + process.arch);
