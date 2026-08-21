// 力扣百题通 · 全站统一顶栏
// 背景：原系统各页 header 各写各的，文档页（/wiki/...）连看板/笔记/做题入口都没有，
//       用户一旦进了文档页就"出不来"，只能改 URL。回路断裂、无统一锚点。
// 解法：注入一条固定顶栏，5 个主入口常驻（首页/知识库/做题/笔记/看板），
//       跨页存活（spaPreserve），SPA 切页后只更新"当前页"高亮。
//       静态页（notes/practice/dashboard）自带 header 仍保留，但顶栏保证全站任意位置都能一键回到任一功能区。
(function () {
  if (window.__siteNavInjected) return;
  window.__siteNavInjected = true;

  // 顶栏常驻入口（顺序 = 用户主流程：首页 → 知识库 → 做题 → 笔记 → 看板）
  // 知识库/做题/笔记/看板用 hash 或 query 形式，避开 Quartz 对 ?query 的吞没；
  // /static/* 路径加 data-router-ignore 走整页跳转（静态页不在 SPA 内容图里）
  const NAV_ITEMS = [
    { label: "首页", href: "/", match: (p) => p === "/" || p === "/index.html" },
    { label: "知识库", href: "/wiki/题目详解/", match: (p) => p.startsWith("/wiki/") },
    { label: "做题", href: "/static/practice/", match: (p) => p.startsWith("/static/practice") },
    { label: "笔记", href: "/static/notes/", match: (p) => p.startsWith("/static/notes"), routerIgnore: true },
    { label: "看板", href: "/static/dashboard/", match: (p) => p.startsWith("/static/dashboard"), routerIgnore: true },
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
    brand.textContent = "力扣百题通";
    nav.appendChild(brand);
    NAV_ITEMS.forEach((it, i) => {
      const a = document.createElement("a");
      a.className = "lc-nav-item";
      a.textContent = it.label;
      a.href = it.href;
      // 静态页走整页跳转，绕开 Quartz SPA 拦截
      if (it.routerIgnore) a.setAttribute("data-router-ignore", "");
      a.dataset.idx = String(i);
      nav.appendChild(a);
    });
    return nav;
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