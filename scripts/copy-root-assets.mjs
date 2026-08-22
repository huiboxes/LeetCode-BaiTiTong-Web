#!/usr/bin/env node
// 把 quartz/static/root/ 下的根级静态文件（robots.txt、ads.txt 等）拷到构建产物 public/ 根目录。
// 原因：Quartz 的 Static emitter 会把 quartz/static/* 拷到 public/static/*（带 /static 前缀），
//       而 robots.txt 必须放在站点根，搜索引擎才会读。故单独走这一步。
// 用法：node scripts/copy-root-assets.mjs [outputDir]   outputDir 默认 public
import { cp, mkdir, readdir } from "fs/promises"
import { existsSync } from "fs"
import { join, resolve } from "path"
import { fileURLToPath } from "url"

const __dirname = fileURLToPath(new URL(".", import.meta.url))
const root = resolve(__dirname, "..")
const src = join(root, "quartz/static/root")
const dest = resolve(process.argv[2] || join(root, "public"))

if (!existsSync(src)) {
  console.log("[copy-root-assets] 源目录不存在，跳过：", src)
  process.exit(0)
}

const files = await readdir(src)
if (!files.length) {
  console.log("[copy-root-assets] 源目录为空，跳过")
  process.exit(0)
}

await mkdir(dest, { recursive: true })
for (const f of files) {
  await cp(join(src, f), join(dest, f), { recursive: true })
  console.log("[copy-root-assets] 拷贝", f, "→", join(dest, f))
}
console.log(`[copy-root-assets] 完成，共 ${files.length} 个文件`)