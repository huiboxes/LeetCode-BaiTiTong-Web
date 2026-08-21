// 力扣百题通 · 在线做题链接修复
// 背景：Quartz 构建期会把 /static/practice/?id=3 当内部链接处理，slugify 吞掉 ?id=3，导致 404。
// 解法：注入脚本把题号放在 data-practice-id、href 不带查询参数；本脚本在客户端把 ?id= 补回去，
//       绕开 Quartz 的构建期链接重写。同时兼容 SPA 切页（DOM 重建后重新扫描）。
(function () {
  if (window.__practiceLinkFixed) return;
  window.__practiceLinkFixed = true;

  function fixLinks(root) {
    const scope = root || document;
    const links = scope.querySelectorAll('a.practice-link[data-practice-id]');
    links.forEach((a) => {
      const id = a.getAttribute('data-practice-id');
      if (!id) return;
      // 用 location.origin 构造绝对基础，再拼 /static/practice/?id=，避免相对路径歧义
      try {
        const url = new URL('/static/practice/?id=' + encodeURIComponent(id), window.location.origin);
        a.href = url.pathname + url.search; // /static/practice/?id=3
      } catch {
        a.href = '/static/practice/?id=' + id;
      }
      // 让它走整页跳转，不被 Quartz SPA 路由拦截（Quartz 认 data-router-ignore）
      a.setAttribute('data-router-ignore', '');
    });
  }

  // 首次渲染
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => fixLinks());
  } else {
    fixLinks();
  }

  // SPA 切页后重新扫描（Quartz 在 document 上派发 "nav"，bubbles=false；popstate 兜底）
  document.addEventListener('nav', () => fixLinks());
  window.addEventListener('popstate', () => fixLinks());

  // 兜底：DOM 变化时扫描（防止某些 Quartz 版本事件名不同）
  const obs = new MutationObserver(() => fixLinks());
  if (document.body) obs.observe(document.body, { childList: true, subtree: true });
})();