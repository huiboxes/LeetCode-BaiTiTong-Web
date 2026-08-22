// 力扣百题通 · 侧栏首次访问默认全展开
// 背景：Quartz Explorer (@quartz-community/explorer) 的客户端渲染函数 N() 里，
//       文件夹默认折叠（`let C = r[u.slug] !== void 0 ? r[u.slug] : !0`，!0=true=折叠），
//       只有 localStorage「fileTree」里记过或当前页路径匹配的文件夹才展开。
//       后果：用户第一次访问时侧栏所有文件夹都是收起的，要点开「知识库」「题目详解」才能看到题目，体验差。
// 解法：监听 explorer 容器 DOM 变化，每个文件夹插入后——
//       若用户没在 fileTree 里显式折叠过该文件夹（即没有 collapsed:true 记录），就强制加 .open 展开它。
//       这样既「首次默认全展开」，又尊重用户后续手动折叠的偏好（手动折叠会写 fileTree，本脚本不再强行展开）。
// 注意：不修改 node_modules 源码（会被 npm install 覆盖），纯客户端增强，跨 SPA 切页生效。
(function () {
  if (window.__explorerDefaultOpen) return;
  window.__explorerDefaultOpen = true;

  // 读取用户显式折叠过的文件夹路径集合（fileTree 里 collapsed===true 的）
  function collapsedSet() {
    const s = new Set();
    try {
      JSON.parse(localStorage.getItem("fileTree") || "[]").forEach((x) => {
        if (x && x.collapsed) s.add(x.path);
      });
    } catch {}
    return s;
  }

  // 把当前 explorer 里所有「未被显式折叠」的文件夹展开
  function expandDefault() {
    const collapsed = collapsedSet();
    document.querySelectorAll(".explorer .folder-outer").forEach((fo) => {
      // 找到对应的 folderpath：folder-outer 的上一个兄弟 .folder-container[data-folderpath]
      const container = fo.previousElementSibling;
      if (!container) return;
      const path = container.dataset.folderpath;
      // 用户没显式折叠过 → 默认展开
      if (!collapsed.has(path)) fo.classList.add("open");
    });
  }

  // explorer 的 L() 在 nav/render 事件后异步渲染（要等 fetchData），
  // 用 MutationObserver 监听 .explorer-ul 子节点变化，一有文件夹插入就补展开。
  function watchExplorer() {
    const ul = document.querySelector(".explorer .explorer-ul");
    if (!ul) return false;
    if (ul.dataset.lcWatched) return true;
    ul.dataset.lcWatched = "1";
    const mo = new MutationObserver(() => expandDefault());
    mo.observe(ul, { childList: true, subtree: true });
    // 首次也跑一次（已渲染的内容）
    expandDefault();
    return true;
  }

  function tick() {
    // explorer 异步渲染，重试几次直到 .explorer-ul 出现
    if (!watchExplorer()) setTimeout(tick, 120);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", tick);
  } else {
    tick();
  }

  // SPA 切页：Quartz 派发 nav 事件后 explorer 会重渲染，重新挂监听
  document.addEventListener("nav", tick);
  document.addEventListener("render", tick);
})();