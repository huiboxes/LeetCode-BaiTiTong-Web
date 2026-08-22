// 力扣百题通 · 性能优化（懒加载 + 链接预取）
// 1. 图片懒加载：给正文所有 <img> 加 loading=lazy + decoding=async，首屏外的图延迟加载，省带宽、提 LCP。
//    （当前题解正文几乎没有内嵌图，主要覆盖未来可能新增的图片与 N 皇后等外链示意图）
// 2. 链接 hover 预取：鼠标悬停站内链接时，用 <link rel=prefetch> 提前拉目标页 HTML，
//    用户点击时秒开（Quartz v5 默认无此机制，补上）。已预取的 URL 不重复预取。
// SPA 切页（document nav 事件）后重新扫描，保证每次切页都生效。
(function () {
  if (window.__lcPerfInjected) return;
  window.__lcPerfInjected = true;

  const prefetched = new Set();

  // 1. 图片懒加载
  function lazyImages() {
    document.querySelectorAll("article img:not([loading])").forEach((img) => {
      img.setAttribute("loading", "lazy");
      img.setAttribute("decoding", "async");
    });
  }

  // 2. 链接 hover 预取（仅站内、仅同源、仅 GET）
  function prefetch(url) {
    if (prefetched.has(url)) return;
    prefetched.add(url);
    const link = document.createElement("link");
    link.rel = "prefetch";
    link.href = url;
    link.as = "document";
    document.head.appendChild(link);
  }

  function isInternalLink(a) {
    if (!a || a.target === "_blank") return false;
    const href = a.getAttribute("href");
    if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:"))
      return false;
    // 仅同源绝对路径或相对路径
    try {
      const u = new URL(a.href, location.href);
      return u.origin === location.origin && u.pathname !== location.pathname;
    } catch (e) {
      return false;
    }
  }

  function bindHoverPrefetch() {
    // 事件委托：鼠标进入链接时预取，避免给每个链接单独绑监听
    document.addEventListener("pointerover", (e) => {
      const a = e.target.closest("a");
      if (!isInternalLink(a)) return;
      prefetch(a.href);
    }, { passive: true, capture: true });
  }

  function run() {
    lazyImages();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run);
  else run();
  bindHoverPrefetch();
  document.addEventListener("nav", () => requestAnimationFrame(run));
})();