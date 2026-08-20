// 力扣百题通 · 笔记链接修复
// 背景：Quartz SPA 路由会拦截 /static/notes/ 链接，尝试当内容页解析 → 页面空白/init 不执行。
//       同时 Quartz 构建期会把 /static/notes/?day=1 重写成 ../static/notes/#day1（吞 ? 和 =）。
// 解法：扫描所有指向 /static/notes/ 的 <a>，规整成绝对路径 /static/notes/#day=N，
//       并加 data-no-spa 让它走整页跳转，绕开 SPA 拦截（静态页不在 SPA 内容图里）。
(function () {
  if (window.__notesLinkFixed) return;
  window.__notesLinkFixed = true;

  // 注入 CSS：隐藏 explorer 里 notes 文件夹节点（14 天路线已融入站内笔记系统，导航只留知识库）
  if (!document.getElementById("hide-notes-folder-css")) {
    const css = document.createElement("style");
    css.id = "hide-notes-folder-css";
    css.textContent =
      '.explorer li:has(.folder-container[data-folderpath="notes/index"]) { display: none !important; }';
    document.head.appendChild(css);
  }

  function fixLinks(root) {
    const scope = root || document;
    const links = scope.querySelectorAll('a[href*="static/notes/"]');
    links.forEach((a) => {
      let href = a.getAttribute("href") || "";
      if (!href) return;
      // 规整相对路径 ../static/notes/ → /static/notes/
      href = href.replace(/^(\.\.\/)+static\/notes\//, "/static/notes/");
      // 统一 hash 形式：#day3 / #day-3 / #day=3 都保留（笔记页 JS 用正则兼容）
      a.href = href;
      // 让它走整页跳转，不被 Quartz SPA 路由拦截（Quartz 认 data-router-ignore，非 data-no-spa）
      a.setAttribute("data-router-ignore", "");
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => fixLinks());
  } else {
    fixLinks();
  }

  // SPA 切页后重新扫描
  window.addEventListener("spa-navigate", () => fixLinks());
  window.addEventListener("popstate", () => fixLinks());

  // 兜底：DOM 变化时扫描
  const obs = new MutationObserver(() => fixLinks());
  if (document.body) obs.observe(document.body, { childList: true, subtree: true });
})();