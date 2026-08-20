// 批量给题目详解插入「在线刷题」入口块
// 用法: node scripts/inject-practice-link.mjs
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const DIR = "content/wiki/题目详解";
const files = await readdir(DIR);

let count = 0;
for (const file of files) {
  if (!file.endsWith(".md")) continue;
  const m = file.match(/^(\d+)-/);
  if (!m) continue;
  const id = m[1];
  const path = join(DIR, file);
  let content = await readFile(path, "utf8");

  // 注意：href 不能带 ?id=，否则 Quartz 构建期会把它当内部链接、slugify 吞掉查询参数。
  // 题号放 data-practice-id，由客户端 practice-link-fix.js 补回 ?id=（绕过 Quartz 链接重写）。
  const block = `
<!-- practice-link -->
> **在线做题：** <a class="practice-link" href="/static/practice/" data-practice-id="${id}">写 Python 代码并运行</a> · Java 跳转 <a href="https://leetcode.cn">LeetCode</a>
<!-- /practice-link -->

`;

  // 若已存在旧块，先移除（保证链接形式可更新，幂等）
  const startMark = "<!-- practice-link -->";
  const endMark = "<!-- /practice-link -->";
  const sIdx = content.indexOf(startMark);
  if (sIdx !== -1) {
    const eIdx = content.indexOf(endMark, sIdx);
    if (eIdx !== -1) {
      // 连同块后的一个空行一起删
      let after = eIdx + endMark.length;
      if (content.slice(after, after + 1) === "\n") after += 1;
      content = content.slice(0, sIdx) + content.slice(after);
    }
  }

  // 在第一个 --- 之后插入（即题目描述区之前）
  const idx = content.indexOf("---");
  if (idx === -1) continue;
  const insertAt = content.indexOf("\n", idx) + 1;
  content = content.slice(0, insertAt) + block + content.slice(insertAt);
  await writeFile(path, content, "utf8");
  count++;
}
console.log(`已为 ${count} 篇题目详解更新刷题入口`);