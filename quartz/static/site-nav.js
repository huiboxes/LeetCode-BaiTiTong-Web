// 力扣百题通 · 全站统一顶栏
// 背景：原系统各页 header 各写各的，文档页（/wiki/...）连看板/笔记/做题入口都没有，
//       用户一旦进了文档页就"出不来"，只能改 URL。回路断裂、无统一锚点。
// 解法：注入一条固定顶栏，4 个主入口常驻（知识库/做题/笔记/看板）+ 右侧「上次浏览」快捷入口，
//       跨页存活（spaPreserve），SPA 切页后只更新"当前页"高亮。
//       品牌名「力扣百题通」仍指向首页介绍页（/），但顶部不再单列「首页」tab——
//       首页的核心入口就是知识库，单列「首页」与「知识库」功能重叠，故合并。
//       静态页（notes/practice/dashboard）自带 header 仍保留，但顶栏保证全站任意位置都能一键回到任一功能区。
(function () {
  if (window.__siteNavInjected) return;
  window.__siteNavInjected = true;

  // i18n 兜底：若 i18n.js 未加载（极端情况），退化为中文硬编码，不阻断顶栏
  const t = (k, vars) => (window.LCI18n ? window.LCI18n.t(k, vars) : k);
  const curLang = () => (window.LCI18n ? window.LCI18n.curLang() : "zh");

  // 顶栏常驻入口（顺序 = 用户主流程：知识库 → 做题 → 笔记 → 看板）
  // 知识库/做题/笔记/看板用 hash 或 query 形式，避开 Quartz 对 ?query 的吞没；
  // /static/* 路径加 data-router-ignore 走整页跳转（静态页不在 SPA 内容图里）
  const NAV_ITEMS = [
    { i18nKey: "nav.knowledge", href: "/wiki/题目详解/", match: (p) => p.startsWith("/wiki/") },
    { i18nKey: "nav.practice", href: "/static/practice/", match: (p) => p.startsWith("/static/practice") },
    { i18nKey: "nav.notes", href: "/static/notes/", match: (p) => p.startsWith("/static/notes"), routerIgnore: true },
    { i18nKey: "nav.dashboard", href: "/static/dashboard/", match: (p) => p.startsWith("/static/dashboard"), routerIgnore: true },
  ];

  const NAV_STYLE = `
    .lc-site-nav {
      position: sticky; top: 0; z-index: 90;
      background: #284b63; color: #fff;
      display: flex; align-items: center; gap: 0.4rem;
      padding: 0 1.2rem; height: 44px;
      font-family: -apple-system, "Source Sans Pro", "PingFang SC", sans-serif;
      font-size: 0.88rem;
      box-shadow: 0 1px 4px rgba(0,0,0,0.12);
      flex-wrap: wrap;
    }
    .lc-site-nav .lc-nav-brand {
      font-weight: 700; font-size: 0.92rem; margin-right: 0.8rem;
      color: #fff; text-decoration: none; letter-spacing: 0.5px;
    }
    .lc-site-nav .lc-nav-item {
      color: rgba(255,255,255,0.78); text-decoration: none;
      padding: 0.28rem 0.7rem; border-radius: 5px; cursor: pointer;
      transition: background 0.15s, color 0.15s;
    }
    .lc-site-nav .lc-nav-item:hover { background: rgba(255,255,255,0.12); color: #fff; }
    .lc-site-nav .lc-nav-item.active { background: rgba(255,255,255,0.2); color: #fff; font-weight: 600; }
    .lc-site-nav .lc-nav-spacer { flex: 1; }
    .lc-site-nav .lc-nav-last {
      color: rgba(255,255,255,0.92); text-decoration: none;
      padding: 0.28rem 0.7rem; border-radius: 5px; cursor: pointer;
      display: inline-flex; align-items: center; gap: 0.35rem;
      background: rgba(255,255,255,0.1); font-size: 0.82rem;
      transition: background 0.15s, color 0.15s;
      max-width: 16rem; overflow: hidden; white-space: nowrap; text-overflow: ellipsis;
    }
    .lc-site-nav .lc-nav-last:hover { background: rgba(255,255,255,0.2); color: #fff; }
    .lc-site-nav .lc-nav-last.empty { display: none; }
    .lc-site-nav .lc-nav-last .lc-last-label { opacity: 0.7; flex-shrink: 0; }
    .lc-site-nav .lc-nav-last .lc-last-title { overflow: hidden; text-overflow: ellipsis; }
    .lc-site-nav .lc-lang-switch {
      display: inline-flex; align-items: center; margin-left: 0.4rem;
      border: 1px solid rgba(255,255,255,0.3); border-radius: 5px; overflow: hidden;
    }
    .lc-site-nav .lc-lang-switch button {
      background: transparent; color: rgba(255,255,255,0.7); border: none;
      padding: 0.18rem 0.5rem; cursor: pointer; font-size: 0.76rem; font-weight: 600;
      font-family: inherit;
    }
    .lc-site-nav .lc-lang-switch button.active { background: rgba(255,255,255,0.22); color: #fff; }
    .lc-site-nav .lc-lang-switch button:hover { color: #fff; }
    @media (max-width: 560px) {
      .lc-site-nav { height: auto; padding: 0.4rem 0.8rem; gap: 0.2rem; }
      .lc-site-nav .lc-nav-brand { margin-right: 0.4rem; }
      .lc-site-nav .lc-nav-item { padding: 0.2rem 0.5rem; font-size: 0.82rem; }
    }
  `;

  function injectStyle() {
    if (document.getElementById("lc-site-nav-style")) return;
    const s = document.createElement("style");
    s.id = "lc-site-nav-style";
    s.textContent = NAV_STYLE;
    document.head.appendChild(s);
  }

  // 判断当前路径高亮哪个项（取第一个匹配的）
  function activeIndex() {
    const p = window.location.pathname;
    for (let i = 0; i < NAV_ITEMS.length; i++) {
      if (NAV_ITEMS[i].match(p)) return i;
    }
    return -1;
  }

  function buildNav() {
    let nav = document.getElementById("lc-site-nav");
    if (nav) return nav;
    injectStyle();
    nav = document.createElement("nav");
    nav.id = "lc-site-nav";
    nav.className = "lc-site-nav";
    const brand = document.createElement("a");
    brand.className = "lc-nav-brand";
    brand.href = "/";
    brand.textContent = t("nav.brand");
    nav.appendChild(brand);
    NAV_ITEMS.forEach((it, i) => {
      const a = document.createElement("a");
      a.className = "lc-nav-item";
      a.textContent = t(it.i18nKey);
      a.href = it.href;
      // 静态页走整页跳转，绕开 Quartz SPA 拦截
      if (it.routerIgnore) a.setAttribute("data-router-ignore", "");
      a.dataset.idx = String(i);
      nav.appendChild(a);
    });
    // 右侧弹性间距 + 「上次浏览」快捷入口（无记录时隐藏）+ 语言切换器
    const spacer = document.createElement("span");
    spacer.className = "lc-nav-spacer";
    nav.appendChild(spacer);
    const last = document.createElement("a");
    last.className = "lc-nav-item lc-nav-last empty";
    last.id = "lc-nav-last";
    last.setAttribute("data-router-ignore", "");
    last.innerHTML =
      `<span class="lc-last-label">${t("nav.lastViewed")}</span><span class="lc-last-title">—</span>`;
    nav.appendChild(last);
    // 语言切换器（中 / EN）
    const langSwitch = document.createElement("span");
    langSwitch.className = "lc-lang-switch";
    langSwitch.id = "lc-lang-switch";
    langSwitch.title = t("nav.langSwitch");
    const langs = [
      { code: "zh", label: "中" },
      { code: "en", label: "EN" },
    ];
    langs.forEach((l) => {
      const b = document.createElement("button");
      b.textContent = l.label;
      b.dataset.lang = l.code;
      b.addEventListener("click", () => {
        if (window.LCI18n) window.LCI18n.setLang(l.code);
      });
      langSwitch.appendChild(b);
    });
    nav.appendChild(langSwitch);
    return nav;
  }

  // 刷新语言切换器的当前态高亮
  function refreshLangSwitch() {
    const sw = document.getElementById("lc-lang-switch");
    if (!sw) return;
    const cur = curLang();
    sw.querySelectorAll("button").forEach((b) => {
      b.classList.toggle("active", b.dataset.lang === cur);
    });
  }

  // 顶栏文案随语言刷新（品牌名 / nav label / 上次浏览 label / 切换器 title）
  function refreshNavI18n() {
    const nav = document.getElementById("lc-site-nav");
    if (!nav) return;
    const brand = nav.querySelector(".lc-nav-brand");
    if (brand) brand.textContent = t("nav.brand");
    const items = nav.querySelectorAll(".lc-nav-item:not(.lc-nav-last)");
    NAV_ITEMS.forEach((it, i) => {
      if (items[i]) items[i].textContent = t(it.i18nKey);
    });
    const lastLabel = nav.querySelector("#lc-nav-last .lc-last-label");
    if (lastLabel) lastLabel.textContent = t("nav.lastViewed");
    const sw = document.getElementById("lc-lang-switch");
    if (sw) sw.title = t("nav.langSwitch");
    refreshLangSwitch();
  }

  // ===== 上次浏览：记录访问历史，顶栏右侧快捷回到上次看过的题目/专题 =====
  // 存 localStorage「lc100:history」，最新在前，最多 20 条，去重（同 URL 只保留最近一次）
  const HISTORY_KEY = "lc100:history";
  const HISTORY_MAX = 20;

  function loadHistory() {
    try { return JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]"); } catch { return []; }
  }
  function saveHistory(list) {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, HISTORY_MAX))); } catch {}
  }

  // 记录当前页（标题取 document.title，去掉站点后缀「力扣百题通」让按钮更短）
  function recordVisit() {
    const url = window.location.pathname + window.location.search + window.location.hash;
    // 排除静态功能页（做题/笔记/看板首页）——只记内容页（题目详解、专题总结、具体题目）
    // 这些才是用户「上次看到哪」的真实诉求；功能页每次都从顶栏进，记了没意义
    if (!url.startsWith("/wiki/")) return;
    let title = (document.title || "").replace(/\s*[·-]\s*力扣百题通.*$/, "").trim();
    if (!title) return;
    const list = loadHistory().filter((x) => x.url !== url);
    list.unshift({ url, title, ts: Date.now() });
    saveHistory(list);
  }

  // 渲染「上次浏览」按钮：显示最近一条与当前页不同的历史
  function renderLastVisit() {
    const el = document.getElementById("lc-nav-last");
    if (!el) return;
    const cur = window.location.pathname + window.location.search + window.location.hash;
    const list = loadHistory();
    const prev = list.find((x) => x.url !== cur);
    if (!prev) {
      el.classList.add("empty");
      el.removeAttribute("href");
      return;
    }
    el.classList.remove("empty");
    el.href = prev.url;
    // wiki 页走 SPA；按钮标题截断防溢出
    const titleEl = el.querySelector(".lc-last-title");
    if (titleEl) titleEl.textContent = prev.title.length > 18 ? prev.title.slice(0, 18) + "…" : prev.title;
    el.title = t("nav.lastViewed") + "：" + prev.title;
  }

  // 插入到页面最顶部（body 第一个子节点之前），保证在所有内容之上
  function mountNav() {
    injectStyle(); // 重新注入样式（Quartz 切页会清掉 head 里非 persist 的 style）
    const nav = buildNav();
    if (nav.parentElement === document.body) {
      // 已挂载，仅刷新高亮
    } else {
      document.body.insertBefore(nav, document.body.firstChild);
    }
    // 刷新高亮态
    const idx = activeIndex();
    nav.querySelectorAll(".lc-nav-item").forEach((el) => {
      el.classList.toggle("active", String(idx) === el.dataset.idx);
    });
    // 刷新语言切换器当前态
    refreshLangSwitch();
    // 刷新「上次浏览」按钮（先渲染再记录，保证按钮显示的是「上一次」而非当前页）
    renderLastVisit();
    recordVisit();
  }

  // 语言切换时刷新顶栏文案
  if (window.LCI18n) {
    window.LCI18n.onLangChange(() => {
      refreshNavI18n();
      renderLastVisit();
    });
  }

  // 首次挂载
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountNav);
  } else {
    mountNav();
  }

  // SPA 切页后重新挂载/刷新高亮（Quartz 在 document 上派发 "nav"，bubbles=false）
  document.addEventListener("nav", mountNav);
  window.addEventListener("popstate", mountNav);

  // 兜底：DOM 变化时确认顶栏仍在（防止被 Quartz 重渲染冲掉）
  const obs = new MutationObserver(() => {
    if (!document.getElementById("lc-site-nav")) mountNav();
  });
  if (document.body) obs.observe(document.body, { childList: true, subtree: false });
})();