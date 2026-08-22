# 力扣百题通 Web 版 (LeetCode-BaiTiTong-Web)

> Obsidian 知识库 → Web 刷题站。Python 站内对拍判题（Pyodide）+ Java 跳转 LeetCode。

基于 [Quartz 5](https://github.com/jackyzha0/quartz) 构建，保留 Obsidian wikilink / 反向链接 / 关系图谱。

## 致谢 / 上游项目

本项目（Web 刷题站）是基于 [mo-lx/LeetCode-BaiTiTong](https://github.com/mo-lx/LeetCode-BaiTiTong)（MIT 协议）的 Obsidian 知识库内容二次开发而来——题解、专题总结、14 天笔记路线均源自该项目，特此致谢。原项目是一套面向 Obsidian + Claudian 的力扣 Hot 100 个人知识库与 14 天速成刷题路线，本仓库在其内容基础上增加了 Web 化呈现、站内对拍判题与 AI 教练等能力。

## 架构

```
Quartz 静态站（文档 + 题解 + 图谱）
   └─ 题目详解页注入「在线刷题」入口
        └─ /static/practice  ← 独立刷题单页应用
             ├─ CodeMirror 编辑器
             ├─ Pyodide Web Worker（对拍判题）
             │     固定用例 → 随机生成器 → 参考解 vs 用户代码 → 比较器 → 20~50 轮
             ├─ Java 跳转 LeetCode（leetcode.cn / leetcode.com 按地区自动选）
             └─ localStorage（代码草稿 + AC 进度）
```

## 判题原理：对拍（差分判题）

不依赖静态期待输出，而是：
1. 文档示例作为固定用例（sanity check）
2. 随机输入生成器产出输入 → 同时喂给**参考解**和**用户代码** → 用题目专属比较器比对输出
3. 跑 20~50 轮，任一轮不一致即 WA

参考解本就公开在题解里，无保密负担；随机输入让硬编码作弊失效，多轮对拍让假 AC 概率趋零。

## 题库数据

`quartz/static/problems/<id>.json`，每题含：
- `reference` 参考解 / `generator` 随机输入生成器 / `comparator` 输出比较器（可空）
- `fixedCases` 文档示例 / `inputType`（array | linkedlist | tree）
- `leetcodeCn` / `leetcodeCom` 跳转链接 / `template` 代码模板

目前已手写 5 题：1 两数之和、206 反转链表、136 只出现一次的数字、104 二叉树最大深度、121 买卖股票。其余 95 题可用脚本从题解批量提取。

## 本地开发

```bash
npm install
npx quartz build --serve   # 文档站 + 刷题页，访问 http://localhost:8080
```

刷题页直连：`http://localhost:8080/static/practice/#<题目ID>`（如 `#1`）。

## 部署（免费）

```bash
npx quartz build            # 产物在 public/
# 推到 GitHub → Cloudflare Pages 连接该仓库 → 自动构建部署
# baseUrl 在 quartz.config.yaml 里改成你的 pages.dev 域名
```

- Cloudflare Pages：免备案、全球 CDN、¥0
- Pyodide：浏览器内运行，¥0
- localStorage：进度存储，¥0
- 总成本 ¥0/月

## 目录

```
content/              Quartz 内容（从原项目 02-Wiki、03-学习笔记 导入）
  wiki/题目详解/      100 篇（已注入刷题入口）
  wiki/专题总结/      13 篇
  notes/              14 天笔记
quartz/static/
  practice/index.html 刷题单页应用
  practice-worker.js  Pyodide 对拍 Worker
  problems/*.json     题库数据
scripts/
  inject-practice-link.mjs  批量注入刷题入口（幂等）
```