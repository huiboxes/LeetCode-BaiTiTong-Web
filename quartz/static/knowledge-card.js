// 力扣百题通 · 题目详解页知识卡片
// 在题目详解页注入「同类题推荐」卡片：从 knowledge.json 取本题同专题的其他题，横向关联练习。
// 题号来源：优先从 URL /wiki/题目详解/{id}-xxx 提取，回退到正文标题「# {id}. xxx」。
// 全局注入、SPA 切页后重新扫描；非题目详解页静默跳过。
(function () {
  if (window.__knowledgeCard) return;
  window.__knowledgeCard = true;

  const KNOWLEDGE_URL = "/static/problems/knowledge.json";
  const INDEX_URL = "/static/problems/index.json";
  let knowledge = null;
  let index = null;

  async function load() {
    if (!knowledge) {
      try {
        const r = await fetch(KNOWLEDGE_URL);
        if (r.ok) knowledge = await r.json();
      } catch {}
    }
    if (!index) {
      try {
        const r = await fetch(INDEX_URL);
        if (r.ok) index = await r.json();
      } catch {}
    }
    return { knowledge, index };
  }

  function getProblemId() {
    // 1. URL: /wiki/题目详解/3-xxx（兼容中文与 percent-encoded 两种 pathname 形式）
    //    Quartz 会把中文路径编码成 %E9... ，故同时匹配编码后的「题目详解」
    const detailRe = /(?:题目详解|%E9%A2%98%E7%9B%AE%E8%AF%A6%E8%A7%A3)\/(\d+)-/;
    const m = location.pathname.match(detailRe);
    if (m) return parseInt(m[1]);
    // 2. 正文标题: Quartz 渲染后 h1 可能是「3-无重复...」或「3. 无重复...」
    const h1 = document.querySelector("article h1, h1");
    if (h1) {
      const hm = h1.textContent.match(/^(\d+)[.\-]/);
      if (hm) return parseInt(hm[1]);
    }
    return null;
  }

  function isDetailPage() {
    return /\/题目详解\//.test(location.pathname) || location.pathname.includes("%E9%A2%98%E7%9B%AE%E8%AF%A6%E8%A7%A3");
  }

  function metaById(id) {
    if (!index) return null;
    return (index.problems || []).find((p) => p.id === id) || null;
  }

  function difficultyClass(d) {
    const dl = (d || "").toLowerCase();
    return dl === "easy" ? "easy" : dl === "hard" ? "hard" : "medium";
  }

  function buildCard(id) {
    const k = knowledge && knowledge.problems && knowledge.problems[String(id)];
    if (!k || !k.siblings || !k.siblings.length) return "";
    // 最多展示 8 个同类题
    const sibs = k.siblings.slice(0, 8);
    const t = (key) => (window.LCI18n ? window.LCI18n.t(key) : key);
    const problemTitle = (m) => (window.LCI18n ? window.LCI18n.problemTitle(m) : m.title);
    const chips = sibs.map((sid) => {
      const m = metaById(sid);
      if (!m) return "";
      const href = `/static/practice/?id=${sid}`;
      const dc = difficultyClass(m.difficulty);
      const title = problemTitle(m);
      return `<a class="kc-chip ${dc}" href="${href}" title="${title}">${sid}. ${title}</a>`;
    }).filter(Boolean).join("");
    if (!chips) return "";
    const topicNames = (k.topicNames || []).map((n) => (window.LCI18n ? window.LCI18n.topic(n) : n)).join(t("dashboard.topicSummary") ? "、" : "、");
    const topicSuffix = topicNames ? ` · ${topicNames}` : "";
    return `<div class="kc-card">
      <div class="kc-title">${t("knowledge.cardTitle")}${topicSuffix}</div>
      <div class="kc-desc">${t("knowledge.cardDesc")}</div>
      <div class="kc-chips">${chips}</div>
    </div>`;
  }

  function inject(cardHtml) {
    if (!cardHtml) return;
    // 避免重复注入
    if (document.getElementById("kc-injected")) return;
    // 插在「专题归类」行之后，或文章顶部
    const article = document.querySelector("article");
    if (!article) return;
    const target = article.querySelector("blockquote") || article.querySelector("h1");
    const wrapper = document.createElement("div");
    wrapper.id = "kc-injected";
    wrapper.innerHTML = cardHtml;
    if (target && target.nextSibling) {
      target.parentNode.insertBefore(wrapper, target.nextSibling);
    } else {
      article.insertBefore(wrapper, article.firstChild);
    }
  }

  function injectStyles() {
    if (document.getElementById("kc-styles")) return;
    const css = `
    .kc-card { margin: 1rem 0; padding: 0.9rem 1rem; background: #f7f9fb; border: 1px solid #dce4ec; border-radius: 8px; }
    .kc-title { font-weight: 600; color: #284b63; font-size: 0.92rem; margin-bottom: 0.3rem; }
    .kc-desc { font-size: 0.8rem; color: #666; margin-bottom: 0.6rem; line-height: 1.5; }
    .kc-chips { display: flex; flex-wrap: wrap; gap: 0.4rem; }
    .kc-chip { display: inline-block; padding: 0.25rem 0.6rem; border-radius: 4px; font-size: 0.78rem; text-decoration: none; border: 1px solid transparent; transition: opacity 0.15s; }
    .kc-chip:hover { opacity: 0.85; }
    .kc-chip.easy { background: #e8f5e9; color: #2e7d32; border-color: #c8e6c9; }
    .kc-chip.medium { background: #fff3e0; color: #ef6c00; border-color: #ffe0b2; }
    .kc-chip.hard { background: #ffebee; color: #c62828; border-color: #ffcdd2; }
    `;
    const style = document.createElement("style");
    style.id = "kc-styles";
    style.textContent = css;
    document.head.appendChild(style);
  }

  async function render(retry) {
    injectStyles();
    try {
      if (!isDetailPage()) return;
      if (document.getElementById("kc-injected")) return;
      const id = getProblemId();
      if (id == null) return;
      await load();
      const card = buildCard(id);
      if (card) {
        inject(card);
      } else if ((retry || 0) < 3) {
        // 数据未就绪（fetch 竞态）或本题无同类题：延迟重试，避免首屏 fetch 慢导致漏注入
        setTimeout(() => render((retry || 0) + 1), 600);
      }
    } catch (e) {
      // 静默：知识卡片是增强，失败不影响阅读
    }
  }

  function boot() {
    render();
    // SPA 首屏 DOM 可能晚于脚本就绪，延迟补一次
    setTimeout(render, 800);
    // Quartz 在 document 上派发 "nav"（bubbles=false，必须 document 监听）
    document.addEventListener("nav", () => render());
    window.addEventListener("popstate", () => render());
    // 语言切换后重渲染卡片（题名/标题随语言刷新）
    if (window.LCI18n) window.LCI18n.onLangChange(() => {
      const old = document.getElementById("kc-injected");
      if (old) old.remove();
      render();
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();