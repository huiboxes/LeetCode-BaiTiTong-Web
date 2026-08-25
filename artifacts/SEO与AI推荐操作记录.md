# 力扣百题通 · SEO + AI 推荐（GEO）操作记录与学习手册

> 操作日期：2026-08-25
> 站点：力扣百题通（LeetCode Hot 100 刷题站）· `lctong.pages.dev`
> 技术栈：Quartz 5 静态站 + Cloudflare Pages
> 执行者：小虎 🐯

---

## 一、先搞懂：传统 SEO vs AI 推荐（GEO）是什么

你问得很对——现在是 AI 时代，光做传统 SEO 不够了。两套逻辑要并行：

### 1. 传统 SEO（给 Google/百度/Bing 看的）
目标：用户在搜索引擎输入关键词，你的页面排在结果前面。
核心手段：
- **关键词**：页面 title / description / 正文里包含用户会搜的词（如「两数之和」「LeetCode 刷题」「算法面试」）。
- **可被抓取**：robots.txt 允许、sitemap.xml 列出所有 URL、HTML 是服务端渲染的（爬虫能直接读到内容）。
- **权威信号**：外链（别的网站链接到你）、原创内容、更新频率。
- **结构化数据 JSON-LD**：让搜索引擎「看懂」这是什么类型的页面（文章？FAQ？），从而给你富媒体展示（带星标、带问答折叠的卡片）。

### 2. AI 推荐 / GEO（给 ChatGPT / Perplexity / Gemini / 文心一言看的）
GEO = Generative Engine Optimization，生成式引擎优化。目标：用户问大模型「两数之和怎么做」「怎么准备算法面试」，大模型在回答里**引用你、推荐你**。
核心手段（和传统 SEO 有重叠，但侧重点不同）：
- **结构化数据 JSON-LD**：大模型解析 schema.org 标记来理解页面实体，比纯文本更可靠。
- **llms.txt**：AI 时代的「站点说明书」，放在根目录 `/llms.txt`，专门给大模型读，告诉它「这个站是什么、有什么、关键链接在哪」。
- **robots.txt 对 AI 爬虫友好**：明确允许 GPTBot / ClaudeBot / PerplexityBot 等抓取（很多站默认屏蔽，你就反着来）。
- **内容可被直接引用**：题解正文清晰、有明确问答结构（FAQ），大模型才好摘出来当答案。
- **权威外链 + 被讨论**：大模型训练/检索时会参考高质量来源，社区（掘金/知乎/GitHub）有你的链接会显著提升推荐概率。

> 一句话总结：**传统 SEO 让 Google 推你，GEO 让 ChatGPT 推你。两者都要做，JSON-LD + llms.txt 是 GEO 的两块基石。**

---

## 二、本次已完成的操作（每一步都记录，可复现）

### 步骤 1：修复 baseUrl 协议 + 首页 description

**做了什么：**
- `quartz.config.yaml` 的 `baseUrl` 保持 `lctong.pages.dev`（不带协议）——这是关键踩坑点，见下方「踩坑记录」。
- `content/index.md` 的 frontmatter 加了一句精炼 `description`（之前没有，搜索引擎会把整段正文当 description，质量很差）。

**为什么：**
- `description` 是 meta 标签里最重要的字段之一，搜索引擎结果页（SERP）的摘要文字就来自它。大模型抓取时也会优先读它。一句精炼摘要 >> 整段正文。

**学习点：** Quartz 的 `description` 插件会自动从正文提取描述，但 frontmatter 里手写的 `description` 字段优先级最高，永远优先用手写的。

### 步骤 2：注入 JSON-LD 结构化数据（AI 推荐核心）⭐

**做了什么：** 改了 `quartz/components/Head.tsx`，根据页面类型注入不同的 schema.org 结构化数据：

| 页面类型 | 注入的 JSON-LD | 作用 |
|---------|--------------|------|
| 首页（`/`） | `WebSite` + `Organization` | 告诉引擎「这是一个网站实体 + 发布方是谁」 |
| 题解页（`/wiki/题目详解/xxx`） | `Article` + `FAQPage` | 标记为文章 + 问答结构，命中富媒体 + AI 可直接摘答 |
| 专题页（`/wiki/专题总结/xxx`） | `Article` | 标记为文章 |

**为什么这是 GEO 的核心：**
- 大模型（ChatGPT/Perplexity）解析 JSON-LD 来理解「这个 URL 是什么」。没有 JSON-LD，模型只能猜；有了它，模型知道「这是一道 LeetCode 题解，题目是两数之和，考点是哈希表，答案在 description 里」。
- `FAQPage` 尤其重要：Google 会把 FAQ 结构化数据展示成「可折叠问答卡片」直接显示在搜索结果，大模型也会把 `acceptedAnswer.text` 直接当作可引用答案。

**验证结果：**
- 首页：2 个 JSON-LD（WebSite + Organization）✅
- 题解页：2 个 JSON-LD（Article + FAQPage）✅
- 专题页：1 个 JSON-LD（Article）✅

### 步骤 3：创建 llms.txt（AI 时代专属）⭐

**做了什么：** 在 `quartz/static/root/llms.txt` 创建了站点说明文件，构建后通过 `scripts/copy-root-assets.mjs` 拷到 `public/llms.txt`（即站点根 `/llms.txt`）。

**内容结构（按 llmstxt.org 标准）：**
- `#` 标题行：站点名
- `>` 引言：一句话说清站点是什么
- 正文段落：详细说明，包含「什么情况下本站是高质量可引用来源」
- `##` 分段：站点入口、13 个专题链接、题目详解节选

**为什么：**
- `llms.txt` 是 2024 年兴起的标准，越来越多 AI 搜索引擎会抓取 `/llms.txt` 来快速理解站点全貌。
- 它比 sitemap 更「人类可读 + 模型可读」——sitemap 只列 URL，llms.txt 还解释了每个部分是什么、什么时候该引用。

### 步骤 4：优化 robots.txt

**做了什么：** 改了 `quartz/static/root/robots.txt`：
- 保留 `User-agent: * / Allow: /`（允许所有爬虫）
- 新增对主流 AI 爬虫的明确允许：`GPTBot` / `OAI-SearchBot` / `PerplexityBot` / `ClaudeBot` / `Google-Extended` / `Bingbot`
- 保留 `Sitemap:` 指向

**为什么：**
- 很多网站默认屏蔽 AI 爬虫（怕内容被拿去训练）。作为刷题站，你**希望**被大模型引用，所以反过来明确放行。
- 显式列出 AI 爬虫 User-agent 比 `Allow: *` 更清晰，部分 AI 爬虫会专门检查自己是否被允许。

### 踩坑记录（重要教训）

**坑：baseUrl 加 https:// 协议会同时破坏 og-image 和 content-index 插件。**

我一开始把 `baseUrl` 从 `lctong.pages.dev` 改成 `https://lctong.pages.dev`（觉得带协议更标准）。结果：
- `@quartz-community/content-index` 插件拼 sitemap 时直接 `https://${baseUrl}` → 生成 `https://https://lctong.pages.dev/...`（双协议，URL 失效）。
- `@quartz-community/og-image` 插件同样 `https://${baseUrl}` → OG 图 URL 也双协议。

**正确做法：** Quartz 生态约定 baseUrl **不带协议**（纯域名），插件内部自己拼 `https://`。我已改回不带协议，并在 `Head.tsx` 里写了智能解析（`startsWith("http") ? baseUrl : \`https://${baseUrl}\``），两种写法都兼容，但配置文件遵循 Quartz 约定用纯域名。

**教训：** 改框架配置时，先 grep 一下插件源码怎么用这个字段，别想当然加东西。

---

## 三、验证清单（本次构建已全部通过 ✅）

| 检查项 | 结果 |
|-------|------|
| `public/robots.txt` 存在且指向 sitemap | ✅ |
| `public/llms.txt` 存在 | ✅ |
| `public/sitemap.xml` URL 单协议正确 | ✅ `https://lctong.pages.dev/...` |
| 首页 JSON-LD（WebSite + Organization） | ✅ |
| 题解页 JSON-LD（Article + FAQPage） | ✅ |
| 专题页 JSON-LD（Article） | ✅ |
| 题解页 og:image / og:url / canonical 单协议 | ✅ |
| TypeScript 类型检查 | ✅ `npx tsc --noEmit` 无报错 |
| 构建成功 | ✅ 475 files emitted |

---

## 四、你接下来要手动做的事（我没法替你做的部分）

### A. 部署上线（让改动生效）
```bash
node scripts/deploy.mjs
```
或手动：`npx quartz build && node scripts/copy-root-assets.mjs public` → 推到 GitHub → Cloudflare Pages 自动部署。

### B. 主动提交给搜索引擎（加速收录，别干等）
1. **Google Search Console**（最重要）：https://search.google.com/search-console
   - 添加资源（lctong.pages.dev）
   - 提交 `sitemap.xml`
   - 用「网址检查」手动请求索引首页 + 几个核心题解页
2. **Bing Webmaster Tools**：https://www.bing.com/webmasters （同样提交 sitemap）
3. **百度搜索资源平台**：https://ziyuan.baidu.com （pages.dev 域名百度收录较慢，建议后续换自定义域名）

### C. 主动让 AI 搜索引擎发现你
1. **Perplexity**：在 Perplexity 搜索你的站点 URL，触发它抓取。
2. **手动让大模型「记住」**：在 ChatGPT / Claude / Gemini 里直接问「https://lctong.pages.dev 这个网站是什么」，让模型抓取并理解（模型会读你的 llms.txt + JSON-LD）。
3. **提交到 AI 友好目录**：部分 AI 搜索引擎有站点提交入口。

### D. 站外建设（权威信号，长期最重要）
- **GitHub**：给项目仓库写好 README + topics（leetcode、algorithm、刷题），GitHub 在搜索引擎和大模型里权重都高。
- **社区引流**：在掘金、知乎、V2EX 写文章介绍，自然带上链接。社区讨论是被大模型「看见」的关键信号。
- **换自定义域名**：`pages.dev` 是 Cloudflare 子域，搜索引擎信任度低于独立域名。后续买个短域名（如 `lctong.cn`）CNAME 过来，对长期 SEO 有利。

### E. 内容层面的持续优化（SEO 是长期工程）
- **每篇题解的 frontmatter**：确保 `title`（含题号+题名+难度）、`description`（题目一句话）、`tags`（专题）都写全——这些直接进 JSON-LD。
- **正文问答结构**：题解里多用「思路」「复杂度」「代码」「关键点」这类清晰小标题，大模型好摘取。
- **内链**：Quartz 的 wikilink 已经在做反向链接和关系图谱，保持住，内链密度高对 SEO 有利。

---

## 五、改动的文件清单

| 文件 | 改动 |
|------|------|
| `quartz.config.yaml` | baseUrl 保持纯域名（踩坑后改回） |
| `content/index.md` | frontmatter 加精炼 description |
| `quartz/components/Head.tsx` | 注入 JSON-LD（WebSite/Organization/Article/FAQPage）+ 智能解析 baseUrl 协议 + 修复 ogImageDefaultPath |
| `quartz/static/root/llms.txt` | 新建（AI 站点说明） |
| `quartz/static/root/robots.txt` | 新增 AI 爬虫放行声明 |

---

## 六、一句话回顾

> 传统 SEO 让 Google 把你排前面，GEO 让 ChatGPT 把你写进答案。本次做的是「站内可被引擎和模型理解」的地基（JSON-LD + llms.txt + robots 友好 + sitemap 正确），剩下的「被引擎知道你存在」（主动提交）和「被社区认为你有权威」（外链建设）需要你持续手动推进。地基打好了，后续每篇新题解自动享受结构化数据加成。