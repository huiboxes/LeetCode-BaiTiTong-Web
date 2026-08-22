// 力扣百题通 · 正文翻译（Google Translate URL 方式）
// 背景：UI/题库标题已人工双语（i18n.js），但 115 篇题解正文是中文。
//       嵌入式 Google Widget 在隐藏容器里不渲染、部分地区 403，故用 URL 方式：
//       点「翻译」→ 新标签打开 translate.google.com/translate?sl=zh-CN&tl=<目标>&u=<当前URL>
//       Google 在其域名下翻译整页（保留原站样式），零 JS 依赖。
// 目标语言：自动跟随浏览器语言（navigator.languages），不看 IP/地区 —— 代理会改 IP，
//       但不会改浏览器语言设置，挂代理的用户也能得到正确的目标语言。
//       简体浏览器 → en（正文已是中文，提供英文版）；繁体（TW/HK/MO/Hant）→ zh-TW；其他 → 原样传 Google。
// 仅文档页（/wiki/）注入；静态功能页 UI 已双语，不需要。
(function () {
  if (window.__pageTranslateInjected) return;
  window.__pageTranslateInjected = true;

  const t = (k, v) => (window.LCI18n ? window.LCI18n.t(k, v) : k);

  function isDocPage() {
    const p = location.pathname;
    return p.startsWith("/wiki/") || p.includes("%E9%A2%98%E7%9B%AE") || p.includes("%E4%B8%93%E9%A2%98");
  }

  function injectStyle() {
    if (document.getElementById("lc-pt-style")) return;
    const css = `
    .lc-pt-btn {
      position: fixed; left: 1rem; bottom: 1rem; z-index: 80;
      display: inline-flex; align-items: center; gap: 0.35rem;
      padding: 0.5rem 0.9rem; border-radius: 999px; cursor: pointer;
      background: #284b63; color: #fff; font-size: 0.82rem; font-weight: 600;
      font-family: -apple-system, "Source Sans Pro", "PingFang SC", sans-serif;
      border: none; box-shadow: 0 2px 8px rgba(0,0,0,0.18);
      text-decoration: none;
      transition: opacity 0.15s, transform 0.15s;
    }
    .lc-pt-btn:hover { opacity: 0.92; transform: translateY(-1px); }
    .lc-pt-btn .lc-pt-icon { font-size: 0.95rem; line-height: 1; }
    @media (max-width: 560px) { .lc-pt-btn { left: 0.6rem; bottom: 0.6rem; padding: 0.4rem 0.7rem; font-size: 0.78rem; } }
    `;
    const s = document.createElement("style");
    s.id = "lc-pt-style";
    s.textContent = css;
    document.head.appendChild(s);
  }

  function buildButton() {
    let btn = document.getElementById("lc-pt-btn");
    if (btn) return btn;
    btn = document.createElement("a");
    btn.id = "lc-pt-btn";
    btn.className = "lc-pt-btn";
    btn.target = "_blank";
    btn.rel = "noopener";
    btn.textContent = t("pt.translate");
    // title 由 updateHref() 设置（含动态目标语言名）
    document.body.appendChild(btn);
    return btn;
  }

  // 目标语言跟随浏览器语言（navigator.languages），与 IP/代理无关：
  //   繁体中文（TW/HK/MO/Hant）→ zh-TW（简体正文转繁体）
  //   简体中文 → en（正文已是简体，提供英文版）
  //   其他语言 → 原样传给 Google（BCP-47 码如 ja / ko / pt-BR / en-US 均被接受）
  function pickTargetLang() {
    const navs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || "en"];
    const primary = String(navs[0] || "en").toLowerCase();
    if (primary.startsWith("zh")) {
      if (/(tw|hk|mo|hant)/.test(primary)) return "zh-TW";
      return "en";
    }
    return String(navs[0]);
  }

  // 目标语言的显示名（按当前 UI 语言），如「日语」/ "Japanese"；Intl 不可用时回退为语言码
  function targetLangName(code) {
    try {
      const ui = window.LCI18n ? window.LCI18n.curLang() : "en";
      const dn = new Intl.DisplayNames([ui === "zh" ? "zh-CN" : "en"], { type: "language" });
      return dn.of(code) || code;
    } catch (e) {
      return code;
    }
  }

  // 更新按钮的 Google 翻译 URL（指向当前页，目标语言 = 浏览器语言）
  function updateHref() {
    const btn = document.getElementById("lc-pt-btn");
    if (!btn) return;
    const tl = pickTargetLang();
    btn.href =
      "https://translate.google.com/translate?sl=zh-CN&tl=" +
      encodeURIComponent(tl) +
      "&u=" +
      encodeURIComponent(location.href);
    btn.title = t("pt.translateTitle", { lang: targetLangName(tl) });
  }

  function mount() {
    if (!isDocPage()) {
      const btn = document.getElementById("lc-pt-btn");
      if (btn) btn.remove();
      return;
    }
    injectStyle();
    buildButton();
    updateHref();
  }

  // 语言切换时刷新按钮文案
  if (window.LCI18n) {
    window.LCI18n.onLangChange(() => {
      const btn = document.getElementById("lc-pt-btn");
      if (!btn) return;
      btn.textContent = t("pt.translate");
      updateHref(); // 刷新 tooltip 中的目标语言显示名
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
  document.addEventListener("nav", () => requestAnimationFrame(mount));
  window.addEventListener("popstate", () => requestAnimationFrame(mount));
})();