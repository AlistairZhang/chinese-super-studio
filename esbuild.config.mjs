import esbuild from "esbuild";
import { builtinModules } from "node:module";
import { readFileSync } from "node:fs";
import process from "process";

const banner = `/*
Chinese Super Studio
本文件由 esbuild 生成，请编辑 src/ 下的源码。
https://github.com/AlistairZhang/chinese-super-studio
*/
/* @lezer/markdown
${readFileSync(new URL("./node_modules/@lezer/markdown/LICENSE", import.meta.url), "utf8").trim()}
*/
`;

const prod = process.argv[2] === "production";
const nodeBuiltins = builtinModules.flatMap((mod) =>
  mod.startsWith("node:") ? [mod, mod.slice(5)] : [mod, `node:${mod}`],
);

const context = await esbuild.context({
  banner: { js: banner },
  entryPoints: ["src/main.ts"],
  bundle: true,
  external: [
    "obsidian",
    "electron",
    "@codemirror/autocomplete",
    "@codemirror/collab",
    "@codemirror/commands",
    "@codemirror/language",
    "@codemirror/lint",
    "@codemirror/search",
    "@codemirror/state",
    "@codemirror/view",
    "@lezer/common",
    "@lezer/highlight",
    "@lezer/lr",
    ...nodeBuiltins,
  ],
  format: "cjs",
  target: "es2020",
  logLevel: "info",
  sourcemap: prod ? false : "inline",
  treeShaking: true,
  minify: prod,
  outfile: "main.js",
});

if (prod) {
  await context.rebuild();
  process.exit(0);
} else {
  await context.watch();
}
