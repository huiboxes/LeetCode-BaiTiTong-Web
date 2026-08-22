#!/usr/bin/env node
// 批量给题目详解 markdown 注入 frontmatter（title / description / tags），修复 SEO description 抓不到的问题。
// 问题：题解正文以 `# 标题` 开头、无 frontmatter，Quartz description 插件按英文句点分句，
//       把 `169.` 当成首句，于是 <meta description> 只剩 "169."，严重影响搜索点击率。
// 方案：从「题目描述」段抽首段纯文本做 description，从标题行抽 title，从「专题归类」行抽 tags，
//       写成 YAML frontmatter 注入文件头。幂等：已有 frontmatter 的文件跳过。
// 用法：node scripts/inject-frontmatter.mjs
import { readdir, readFile, writeFile } from "fs/promises"
import { join } from "path"
import { fileURLToPath } from "url"

const __dirname = fileURLToPath(new URL(".", import.meta.url))
const dir = join(__dirname, "..", "content/wiki/题目详解")

// 把一段 markdown 转成纯文本：去代码块/行内代码/链接/加粗/图片
function mdToText(md) {
  return md
    .replace(/```[\s\S]*?```/g, "") // 代码块
    .replace(/`([^`]+)`/g, "$1") // 行内代码
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "") // 图片
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1") // 链接保留文字
    .replace(/\*\*([^*]+)\*\*/g, "$1") // 加粗
    .replace(/\*([^*]+)\*/g, "$1") // 斜体
    .replace(/^>\s?/gm, "") // 引用标记
    .replace(/^[-*]\s+/gm, "") // 列表标记
    .replace(/\n{2,}/g, "\n") // 压缩空行
    .replace(/\s+/g, " ")
    .trim()
}

function extractDescription(content) {
  // 「题目描述」段到下一个 ## 之间
  const m = content.match(/## 题目描述\s*([\s\S]*?)(?=\n## |\n---\s*\n|$)/)
  if (!m) return ""
  const text = mdToText(m[1])
  // 取到第一个句号/问号/感叹号为止（中文句末标点），不超过 150 字
  const firstSentence = text.match(/^[^。？!！?]+[。？!！?]?/)
  let desc = (firstSentence ? firstSentence[0] : text).trim()
  if (desc.length > 150) desc = desc.slice(0, 147) + "..."
  return desc
}

function extractTitle(content) {
  const m = content.match(/^#\s+(.+)$/m)
  return m ? m[1].trim() : ""
}

function extractTags(content) {
  // > **专题归类：** [[专题总结/01-哈希表|01-哈希表]] · [[...|07-栈与堆]]
  const line = content.match(/专题归类[：:]\s*\*?\*?\s*(.+)/)
  if (!line) return []
  const tags = []
  const re = /\[\[专题总结\/([^\]|]+)\|?[^\]]*\]\]/g
  let m
  while ((m = re.exec(line[1])) !== null) tags.push(m[1].trim())
  return tags
}

function buildFrontmatter(title, description, tags) {
  const fm = ["---"]
  fm.push(`title: ${JSON.stringify(title)}`)
  fm.push(`description: ${JSON.stringify(description)}`)
  if (tags.length) fm.push(`tags: [${tags.map((t) => JSON.stringify(t)).join(", ")}]`)
  fm.push("---")
  fm.push("") // frontmatter 后空一行
  return fm.join("\n")
}

const files = (await readdir(dir)).filter((f) => f.endsWith(".md"))
let injected = 0,
  skipped = 0,
  failed = 0

for (const f of files) {
  const path = join(dir, f)
  const content = await readFile(path, "utf8")

  if (content.startsWith("---")) {
    skipped++
    continue
  }

  const title = extractTitle(content)
  const description = extractDescription(content)
  const tags = extractTags(content)

  if (!description) {
    console.warn(`[warn] 未抽到 description：${f}`)
    failed++
    continue
  }

  const fm = buildFrontmatter(title, description, tags)
  await writeFile(path, fm + content, "utf8")
  injected++
  console.log(`[ok] ${f}  →  desc="${description.slice(0, 40)}..."  tags=[${tags.join(", ")}]`)
}

console.log(`\n注入 ${injected}，跳过(已有 frontmatter) ${skipped}，失败 ${failed}，共 ${files.length}`)