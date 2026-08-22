#!/usr/bin/env node
// 力扣百题通 · 一键部署到 Cloudflare Pages
// 流程：quartz build → 拷 robots.txt 到 public 根 → wrangler pages deploy
// 凭证要求（二选一）：
//   A. 环境变量：export CLOUDFLARE_API_TOKEN=xxx  &&  export CLOUDFLARE_ACCOUNT_ID=xxx
//   B. 已 wrangler login（浏览器授权），无需环境变量
// 用法：node scripts/deploy.mjs
import { execSync } from "child_process"
import { existsSync } from "fs"

const PROJECT = "lctong"
const OUTPUT = "public"

function run(cmd, label) {
  console.log(`\n▶ ${label}`)
  console.log(`  $ ${cmd}`)
  execSync(cmd, { stdio: "inherit", cwd: process.cwd() })
}

// 1. 构建
run("npx quartz build", "构建 Quartz 站点")

// 2. 拷贝根级静态资源（robots.txt）
run("node scripts/copy-root-assets.mjs public", "拷贝 robots.txt 等根级资源")

// 3. 校验产物
if (!existsSync(`${OUTPUT}/index.html`)) {
  console.error("✗ 构建产物缺失 index.html，终止")
  process.exit(1)
}
console.log(`\n✓ 产物就绪：${OUTPUT}/index.html 等`)

// 4. 部署
const hasToken = process.env.CLOUDFLARE_API_TOKEN && process.env.CLOUDFLARE_ACCOUNT_ID
const authNote = hasToken
  ? "使用环境变量 CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID"
  : "未检测到环境变量，依赖 wrangler login 登录态"

run(
  hasToken
    ? `npx wrangler pages deploy ${OUTPUT} --project-name=${PROJECT}`
    : `npx wrangler pages deploy ${OUTPUT} --project-name=${PROJECT}`,
  `部署到 Cloudflare Pages（项目：${PROJECT}）—— ${authNote}`,
)

console.log(`\n🎉 部署完成。访问 https://${PROJECT}.pages.dev 验证。`)