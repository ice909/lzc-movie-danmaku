import path from "node:path"
import { fileURLToPath } from "node:url"
import { buildPlugin } from "@lzc-movie/plugin-sdk/build"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, "..")

await buildPlugin({
  rootDir,
  backendEntry: "src/backend.mjs",
  outDir: "dist",
})
