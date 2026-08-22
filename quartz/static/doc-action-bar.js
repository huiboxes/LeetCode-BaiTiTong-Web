// 力扣百题通 · 文档页操作条（标记学完 / 去做题 / 记笔记 / 上一题下一题）
// 背景：文档页（/wiki/题目详解/N-xxx）只能看，没法标记学完 → 进度追不上、关系图谱灰显；
//       也没有"去这题做题""记笔记"入口。且操作条只在顶部，用户读完得往上翻才能标记。
// 解法：题目详解页注入两处操作条：
//   ① 顶部：h1 下方（标记学完 / 去做题 / 记笔记）
//   ② 底部：正文末尾（上一题 / 标记学完 / 去做题 / 记笔记 / 下一题）—— 用户读完直接操作
//   「标记为已学完」→ 写 lc100:done:problem:{id}，触发 progress-sync 让图谱高亮
//   「上一题/下一题」→ 从 index.json 题单顺序取相邻题，跳 /wiki/题目详解/N-标题
//   题号从 URL pathname 提取，data-practice-id 兜底。仅题目详解页生效。
(function () {
  if (window.__docActionBarInjected) return;
  window.__docActionBarInjected = true;

  const INDEX_URL = "/static/problems/index.json";
  let PROBLEM_LIST = null; // [{id, slug, title, ...}] 按 id 升序的题单

  async function loadProblemList() {
    if (PROBLEM_LIST) return PROBLEM_LIST;
    try {
      const r = await fetch(INDEX_URL);
      if (r.ok) {
        const d = await r.json();
        PROBLEM_LIST = (d && d.problems) || [];
      }
    } catch {}
    return PROBLEM_LIST || [];
  }

  // 取相邻题：返回 {prev:{id,title}, next:{id,title}}
  function getNeighbors(id) {
    if (!PROBLEM_LIST || !PROBLEM_LIST.length) return { prev: null, next: null };
    const idx = PROBLEM_LIST.findIndex((p) => String(p.id) === String(id));
    if (idx < 0) return { prev: null, next: null };
    return {
      prev: idx > 0 ? PROBLEM_LIST[idx - 1] : null,
      next: idx < PROBLEM_LIST.length - 1 ? PROBLEM_LIST[idx + 1] : null,
    };
  }

  // 文档页 URL：/wiki/题目详解/{id}-{title}
  function docUrl(p) {
    if (!p) return null;
    return `/wiki/题目详解/${p.id}-${p.title}`;
  }

  const STYLE = `
    .lc-doc-actions {
      display: flex; gap: 0.5rem; flex-wrap: wrap; align-items: center;
      margin: 0.6rem 0 1.2rem; padding: 0.6rem 0.8rem;
      background: #f0f4f8; border: 1px solid #d4e0ea; border-radius: 8px;
      font-family: -apple-system, "Source Sans Pro", "PingFang SC", sans-serif;
    }
    .lc-doc-actions.bottom { margin: 1.6rem 0 0.8rem; }
    .lc-doc-actions .lc-da-label { font-size: 0.82rem; color: #555; margin-right: 0.3rem; }
    .lc-doc-actions .lc-da-btn {
      padding: 0.35rem 0.9rem; border-radius: 6px; cursor: pointer;
      font-size: 0.84rem; font-weight: 500; text-decoration: none;
      border: 1px solid #d4e0ea; background: #fff; color: #284b63;
      font-family: inherit; display: inline-flex; align-items: center; gap: 0.3rem;
      transition: background 0.15s, border-color 0.15s;
    }
    .lc-doc-actions .lc-da-btn:hover { background: #e2ecf4; border-color: #284b63; }
    .lc-doc-actions .lc-da-btn.done {
      background: #e8f5e9; color: #2e7d32; border-color: #2e7d32;
    }
    .lc-doc-actions .lc-da-btn.done::before { content: "✓ "; }
    .lc-doc-actions .lc-da-btn.primary {
      background: #284b63; color: #fff; border-color: #284b63;
    }
    .lc-doc-actions .lc-da-btn.primary:hover { background: #1f3d52; }
    .lc-doc-actions .lc-da-spacer { flex: 1; }
    .lc-doc-actions .lc-da-hint { font-size: 0.78rem; color: #888; }
    .lc-doc-actions .lc-da-nav {
      display: inline-flex; align-items: center; gap: 0.35rem;
      font-size: 0.82rem; color: #555;
    }
    .lc-doc-actions .lc-da-nav a {
      color: #284b63; text-decoration: none; font-weight: 600;
      padding: 0.2rem 0.5rem; border-radius: 5px; border: 1px solid #d4e0ea; background: #fff;
    }
    .lc-doc-actions .lc-da-nav a:hover { background: #e2ecf4; }
    .lc-doc-actions .lc-da-nav a.disabled { color: #bbb; pointer-events: none; background: #f7f7f7; }
  `;

  function injectStyle() {
    if (document.getElementById("lc-doc-actions-style")) return;
    const s = document.createElement("style");
    s.id = "lc-doc-actions-style";
    s.textContent = STYLE;
    document.head.appendChild(s);
  }

  // 从 URL pathname 提取题号：/wiki/题目详解/1-两数之和 → 1（pathname 中文会被编码，先 decode）
  function getProblemIdFromPath() {
    let p = location.pathname;
    try { p = decodeURIComponent(p); } catch {}
    const m = p.match(/\/wiki\/[^/]+\/(\d+)-/);
    if (m) return parseInt(m[1], 10);
    return null;
  }

  // 兜底：从页面里的 practice-link data-practice-id 提取
  function getProblemIdFromLink() {
    const a = document.querySelector('a.practice-link[data-practice-id]');
    if (a) {
      const v = a.getAttribute("data-practice-id");
      if (v) return parseInt(v, 10);
    }
    return null;
  }

  // 是否题目详解页（pathname 中文被 URL 编码，需先 decode 再匹配）
  function isProblemDoc() {
    try {
      return /\/wiki\/题目详解\//.test(decodeURIComponent(location.pathname));
    } catch {
      return /\/wiki\/[^/]+\/\d+-/.test(location.pathname);
    }
  }

  function doneKey(id) { return `lc100:done:problem:${id}`; }
  function isDone(id) { return !!localStorage.getItem(doneKey(id)); }

  function toggleDone(id, btn) {
    const was = isDone(id);
    if (was) localStorage.removeItem(doneKey(id));
    else localStorage.setItem(doneKey(id), String(Date.now()));
    // 同步刷新所有操作条上的「标记学完」按钮（顶部+底部）
    document.querySelectorAll(".lc-da-btn.lc-da-done").forEach((b) => {
      if (String(b.dataset.id) === String(id)) refreshDoneBtn(id, b);
    });
    // 触发 progress-sync 重新合并 graph-visited，并通知 graph 重渲染
    window.dispatchEvent(new CustomEvent("nav", { detail: { url: window.location.pathname } }));
    window.dispatchEvent(new CustomEvent("lc100:done-changed"));
  }

  function refreshDoneBtn(id, btn) {
    const done = isDone(id);
    const t = (k) => (window.LCI18n ? window.LCI18n.t(k) : k);
    btn.classList.toggle("done", done);
    btn.textContent = done ? t("docbar.doneCancel") : t("docbar.markDone");
  }

  // 构建操作条。opts: {bottom:bool, neighbors:{prev,next}}
  function buildBar(id, opts) {
    opts = opts || {};
    injectStyle();
    const t = (k) => (window.LCI18n ? window.LCI18n.t(k) : k);
    const bar = document.createElement("div");
    bar.className = "lc-doc-actions" + (opts.bottom ? " bottom" : "");
    bar.id = opts.bottom ? "lc-doc-actions-bottom" : "lc-doc-actions-top";

    const label = document.createElement("span");
    label.className = "lc-da-label";
    label.textContent = opts.bottom ? t("docbar.bottomLabel") : t("docbar.topLabel");
    bar.appendChild(label);

    // 标记学完
    const doneBtn = document.createElement("button");
    doneBtn.className = "lc-da-btn lc-da-done";
    doneBtn.dataset.id = String(id);
    refreshDoneBtn(id, doneBtn);
    doneBtn.addEventListener("click", () => toggleDone(id, doneBtn));
    bar.appendChild(doneBtn);

    // 去做题
    const practiceBtn = document.createElement("a");
    practiceBtn.className = "lc-da-btn primary";
    practiceBtn.href = `/static/practice/#${id}`;
    practiceBtn.setAttribute("data-router-ignore", "");
    practiceBtn.textContent = t("docbar.practice");
    bar.appendChild(practiceBtn);

    // 记笔记
    const noteBtn = document.createElement("a");
    noteBtn.className = "lc-da-btn";
    noteBtn.href = `/static/notes/#problem=${id}`;
    noteBtn.setAttribute("data-router-ignore", "");
    noteBtn.textContent = t("docbar.note");
    bar.appendChild(noteBtn);

    const spacer = document.createElement("span");
    spacer.className = "lc-da-spacer";
    bar.appendChild(spacer);

    if (opts.bottom && opts.neighbors) {
      // 上一题 / 下一题
      const nav = document.createElement("span");
      nav.className = "lc-da-nav";
      const prev = opts.neighbors.prev;
      const next = opts.neighbors.next;
      nav.innerHTML = `<span>${t("docbar.listLabel")}</span>` +
        `<a class="${prev ? "" : "disabled"}" href="${prev ? docUrl(prev) : "#"}" ${prev ? "" : "aria-disabled=\"true\""}>${t("docbar.prev")}</a>` +
        `<a class="${next ? "" : "disabled"}" href="${next ? docUrl(next) : "#"}" ${next ? "" : "aria-disabled=\"true\""}>${t("docbar.next")}</a>`;
      // 文档页之间走 Quartz SPA（不加 data-router-ignore），切页更快且保留状态
      bar.appendChild(nav);
    } else {
      // 顶部只放提示
      const hint = document.createElement("span");
      hint.className = "lc-da-hint";
      hint.textContent = t("docbar.hint");
      bar.appendChild(hint);
    }

    return bar;
  }

  async function mount() {
    if (!isProblemDoc()) return;
    const id = getProblemIdFromPath() || getProblemIdFromLink();
    if (!id) return;

    // 加载题单（算上下题用）
    await loadProblemList();
    const neighbors = getNeighbors(id);

    // —— 顶部操作条 ——
    const topExisting = document.getElementById("lc-doc-actions-top");
    const topBar = buildBar(id, { bottom: false });
    if (topExisting) {
      topExisting.replaceWith(topBar);
    } else {
      const h1 = document.querySelector(".page-header h1") || document.querySelector("h1");
      if (h1) h1.insertAdjacentElement("afterend", topBar);
    }

    // —— 底部操作条（含上下题）——
    const bottomExisting = document.getElementById("lc-doc-actions-bottom");
    const bottomBar = buildBar(id, { bottom: true, neighbors });
    if (bottomExisting) {
      bottomExisting.replaceWith(bottomBar);
    } else {
      // 插入到正文末尾：优先 .page-footer 之前，其次 hr 之前，最后 content 容器末尾
      const footer = document.querySelector(".page-footer");
      const hr = document.querySelector(".center > hr, hr");
      const content = document.querySelector(".center") || document.querySelector("#quartz-body") || document.body;
      if (footer) footer.insertAdjacentElement("beforebegin", bottomBar);
      else if (hr) hr.insertAdjacentElement("beforebegin", bottomBar);
      else content.appendChild(bottomBar);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => requestAnimationFrame(mount));
  } else {
    requestAnimationFrame(mount);
  }
  // Quartz 在 document 上派发 "nav" 事件（bubbles=false，必须 document 监听）
  document.addEventListener("nav", () => requestAnimationFrame(mount));
  window.addEventListener("popstate", () => requestAnimationFrame(mount));
  // 语言切换后重渲染操作条（文案随语言刷新）
  if (window.LCI18n) window.LCI18n.onLangChange(() => requestAnimationFrame(mount));
})();