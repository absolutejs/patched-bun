import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const cwd = process.cwd();
const dir = mkdtempSync(join(tmpdir(), "bun-build-"));
const write = (name, code) => writeFileSync(join(dir, name), code);
async function build(name, options) {
  const result = await Bun.build({
    entrypoints: [join(dir, name)],
    target: "browser",
    ...options,
  });
  assert.equal(result.outputs.length, 1);
  return result.outputs[0].text();
}
try {
  process.chdir(dir);
  write(
    "tsconfig.json",
    JSON.stringify({
      compilerOptions: { jsx: "react-jsx", jsxImportSource: "app" },
    }),
  );
  write("page.tsx", "export const page = <main />");
  const jsx = { runtime: "automatic", importSource: "renderer" };
  const external = ["app/*", "renderer/*"];
  assert.match(await build("page.tsx", { external }), /app\/jsx-runtime/);
  assert.match(
    await build("page.tsx", { external, jsx, development: true }),
    /renderer\/jsx-dev-runtime/,
  );
  assert.match(
    await build("page.tsx", {
      external,
      jsx: { ...jsx, development: true },
      development: false,
    }),
    /renderer\/jsx-runtime/,
  );

  write("routes.js", 'export { default } from "virtual:routes";');
  const source = await build("routes.js", {
    plugins: [
      {
        name: "routes",
        setup(builder) {
          builder.onResolve({ filter: /^virtual:routes$/ }, () => ({
            path: "routes",
            namespace: "routes",
          }));
          builder.onLoad({ filter: /^routes$/, namespace: "routes" }, () => ({
            contents: 'export { default } from "./child";',
            loader: "js",
          }));
          builder.onResolve(
            { filter: /^\.\/child$/, namespace: "routes" },
            () => ({ path: "child", namespace: "pages" }),
          );
          builder.onLoad({ filter: /^child$/, namespace: "pages" }, () => ({
            contents: 'export default "child-page";',
            loader: "js",
          }));
        },
      },
    ],
  });
  assert.equal(
    (await import("data:text/javascript," + encodeURIComponent(source)))
      .default,
    "child-page",
  );

  write("style.css", ".page { width: stretch; }");
  assert.match(
    await build("style.css", { cssTarget: "safari14", minify: true }),
    /-webkit-fill-available/,
  );
  assert.doesNotMatch(
    await build("style.css", { cssTarget: "esnext", minify: true }),
    /-webkit-fill-available/,
  );
  await assert.rejects(build("style.css", { cssTarget: "invalid" }));
  console.log(
    "JSX precedence, virtual imports, plugin namespaces and CSS targets passed",
  );
} finally {
  process.chdir(cwd);
  rmSync(dir, { recursive: true, force: true });
}
