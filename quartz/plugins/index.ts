import { StaticResources } from "../util/resources"
import { BuildCtx } from "../util/ctx"

export function getStaticResourcesFromPlugins(ctx: BuildCtx) {
  const staticResources: StaticResources = {
    css: [],
    js: [],
    additionalHead: [],
  }

  for (const transformer of [...ctx.cfg.plugins.transformers, ...ctx.cfg.plugins.emitters]) {
    const res = transformer.externalResources ? transformer.externalResources(ctx) : {}
    if (res?.js) {
      staticResources.js.push(...res.js)
    }
    if (res?.css) {
      staticResources.css.push(...res.css)
    }
    if (res?.additionalHead) {
      staticResources.additionalHead.push(...res.additionalHead)
    }
  }

  // if serving locally, listen for rebuilds and reload the page
  if (ctx.argv.serve) {
    const wsUrl = ctx.argv.remoteDevHost
      ? `wss://${ctx.argv.remoteDevHost}:${ctx.argv.wsPort}`
      : `ws://localhost:${ctx.argv.wsPort}`

    staticResources.js.push({
      loadTime: "afterDOMReady",
      contentType: "inline",
      script: `
        const socket = new WebSocket('${wsUrl}')
        // reload(true) ensures resources like images and scripts are fetched again in firefox
        socket.addEventListener('message', () => document.location.reload(true))
      `,
    })
  }

  // 文档页 AI 对话浮层（全局注入，SPA 切页保留）
  staticResources.js.push({
    loadTime: "afterDOMReady",
    contentType: "external",
    src: "/static/doc-ai.js",
    spaPreserve: true,
  })

  // 图谱数据桥接：把 const fetchData 挂到 window，修复 @quartz-community/graph 跨作用域取不到 fetchData 导致图谱空白
  staticResources.js.push({
    loadTime: "afterDOMReady",
    contentType: "external",
    src: "/static/graph-data-bridge.js",
    spaPreserve: true,
  })

  // 在线做题链接修复：把 data-practice-id 补回 ?id=，绕过 Quartz 构建期对查询参数的吞没
  staticResources.js.push({
    loadTime: "afterDOMReady",
    contentType: "external",
    src: "/static/practice-link-fix.js",
    spaPreserve: true,
  })

  // 笔记链接修复：给 /static/notes/ 链接加 data-no-spa，绕过 SPA 拦截让浏览器整页加载静态笔记页
  staticResources.js.push({
    loadTime: "afterDOMReady",
    contentType: "external",
    src: "/static/notes-link-fix.js",
    spaPreserve: true,
  })

  // 学习进度同步到关系图谱：已学完的题合并进 graph-visited，让图谱高亮已学、灰显未学
  staticResources.js.push({
    loadTime: "afterDOMReady",
    contentType: "external",
    src: "/static/progress-sync.js",
    spaPreserve: true,
  })

  // 首页进度卡片：读 localStorage 在首页渲染迷你看板（仅在首页有挂载点时生效）
  staticResources.js.push({
    loadTime: "afterDOMReady",
    contentType: "external",
    src: "/static/home-progress.js",
    spaPreserve: true,
  })

  // 题目详解页知识卡片：注入「同类题推荐」（同专题横向关联，仅在题目详解页生效）
  staticResources.js.push({
    loadTime: "afterDOMReady",
    contentType: "external",
    src: "/static/knowledge-card.js",
    spaPreserve: true,
  })

  // 多语言字典 + 语言切换：必须在 site-nav.js 之前加载，顶栏 label 与切换器依赖 LCI18n
  staticResources.js.push({
    loadTime: "afterDOMReady",
    contentType: "external",
    src: "/static/i18n.js",
    spaPreserve: true,
  })

  // 全站统一顶栏：4 个主入口常驻（知识库/做题/笔记/看板）+「上次浏览」快捷入口，跨页存活，解决文档页"出不来"、各页回路断裂
  staticResources.js.push({
    loadTime: "afterDOMReady",
    contentType: "external",
    src: "/static/site-nav.js",
    spaPreserve: true,
  })

  // 侧栏首次访问默认全展开：Quartz Explorer 默认折叠所有文件夹，首次进站要手动点开才能看题目，这里改为默认展开（尊重用户手动折叠偏好）
  staticResources.js.push({
    loadTime: "afterDOMReady",
    contentType: "external",
    src: "/static/explorer-default-open.js",
    spaPreserve: true,
  })

  // 文档页操作条：题目详解页注入「标记学完/去做题/记笔记」，把文档页从只能看变成可操作，进度可追踪、图谱可高亮
  staticResources.js.push({
    loadTime: "afterDOMReady",
    contentType: "external",
    src: "/static/doc-action-bar.js",
    spaPreserve: true,
  })

  // 正文翻译：文档页左下角「翻译正文」按钮，新标签打开 Google 翻译整页；目标语言自动跟随浏览器语言（navigator.languages），不受 IP/代理影响
  staticResources.js.push({
    loadTime: "afterDOMReady",
    contentType: "external",
    src: "/static/page-translate.js",
    spaPreserve: true,
  })

  // 性能优化：图片懒加载（loading=lazy）+ 站内链接 hover 预取（<link rel=prefetch>，补 Quartz v5 缺失的切页预加载）
  staticResources.js.push({
    loadTime: "afterDOMReady",
    contentType: "external",
    src: "/static/perf-optimizer.js",
    spaPreserve: true,
  })

  return staticResources
}

export * from "./transformers"
export * from "./filters"
export * from "./emitters"
export * from "./types"
export * from "./config"
export * as PageTypes from "./pageTypes"
export * as PluginLoader from "./loader"
