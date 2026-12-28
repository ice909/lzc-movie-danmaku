import fs from "node:fs"
import module from "node:module"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import vm from "node:vm"
import * as esbuild from "esbuild"

if (typeof module.registerHooks === "function") {
  const vueStubUrl = "data:text/javascript," + encodeURIComponent(
    [
      "export const defineComponent = (opts) => opts;",
      "export const h = (type, props, children) => ({ type, props, children });",
      "export const ref = (value) => ({ value });",
      "export const reactive = (obj) => obj;",
      "export const computed = (fn) => ({ get value() { return fn(); } });",
      "export const watch = () => () => {};",
      "export const onMounted = () => {};",
      "export const onBeforeUnmount = () => {};",
    ].join("\n")
  )
  module.registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier === "vue") return { url: vueStubUrl, shortCircuit: true }
      return nextResolve(specifier, context)
    },
  })
}

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, "..")
const manifest = JSON.parse(fs.readFileSync(path.join(rootDir, "plugin.json"), "utf8"))

if (manifest.apiVersion !== "2.0" || !manifest.runtime?.backend) {
  throw new Error("plugin.json must declare apiVersion 2.0 and runtime.backend")
}

const backendOutfile = path.resolve(rootDir, manifest.runtime.backend)
fs.mkdirSync(path.dirname(backendOutfile), { recursive: true })

await esbuild.build({
  entryPoints: [path.join(rootDir, "src/backend.mjs")],
  outfile: backendOutfile,
  bundle: true,
  format: "cjs",
  platform: "neutral",
  mainFields: ["module", "main"],
  conditions: ["import", "default"],
  target: ["es2022"],
  charset: "utf8",
  legalComments: "none",
})

const backendCode = fs.readFileSync(backendOutfile, "utf8")
new vm.Script(
  `(function() {\n  const module = { exports: {} };\n  const exports = module.exports;\n${backendCode}\n  return module.exports;\n});`,
  { filename: backendOutfile }
)

if (manifest.runtime?.frontend?.entry) {
  const frontendOutfile = path.resolve(rootDir, manifest.runtime.frontend.entry)
  fs.mkdirSync(path.dirname(frontendOutfile), { recursive: true })

  await esbuild.build({
    entryPoints: [path.join(rootDir, "src/frontend.mjs")],
    outfile: frontendOutfile,
    bundle: true,
    format: "esm",
    platform: "browser",
    target: ["es2022"],
    external: ["vue"],
    charset: "utf8",
    legalComments: "none",
  })

  const mod = await import(`${pathToFileURL(frontendOutfile).href}?v=${Date.now()}`)
  const register = mod.register ?? mod.default
  if (typeof register !== "function") {
    throw new Error(`${manifest.runtime.frontend.entry} must export register(ctx)`)
  }
}

if (manifest.runtime?.frontend?.style) {
  const styleSrc = path.join(rootDir, "src/style.css")
  const styleOutfile = path.resolve(rootDir, manifest.runtime.frontend.style)
  fs.mkdirSync(path.dirname(styleOutfile), { recursive: true })
  fs.copyFileSync(styleSrc, styleOutfile)
}
