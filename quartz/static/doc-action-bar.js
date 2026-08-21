// 力扣百题通 · 文档页操作条（标记学完 / 去做题 / 记笔记）
// 背景：文档页（/wiki/题目详解/N-xxx）只能看，没法标记学完 → 进度追不上、关系图谱灰显；
//       也没有"去这题做题""记笔记"入口，用户看完详解想操作得自己拼 URL。
// 解法：在题目详解页 h1 下方注入操作条：
//   ①「标记为已学完 / 已学完」→ 写 lc100:done:problem:{id}，触发 nav 事件让 progress-sync + 图谱刷新
//   ②「去这题做题」→ 跳 /static/practice/#id（hash 形式，绕开 Quartz 吞 ?query）
//   ③「记笔记」→ 跳 /static/notes/#problem=id
//   题号从 URL pathname（/wiki/题目详解/1-两数之和）提取，data-practice-id 兜底。
//   仅在题目详解页生效，其他页（专题总结/首页）不注入。
(function () {
  if (window.__docActionBarInjected) return;
  window.__docActionBarInjected = true;

  const STYLE = `
    .lc-doc-actions {
      display: flex; gap: 0.5rem; flex-wrap: wrap; align-items: center;
      margin: 0.6rem 0 1.2rem; padding: 0.6rem 0.8rem;
      background: #f0f4f8; border: 1px solid #d4e0ea; border-radius: 8px;
      font-family: -apple-system, "Source Sans Pro", "PingFang SC", sans-serif;
    }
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
  `;

  function injectStyle() {
    if (document.getElementById("lc-doc-actions-style")) return;
    const s = document.createElement("style");
    s.id = "lc-doc-actions-style";
    s.textContent = STYLE;
    document.head.appendChild(s);
  }

  // 从 URL pathname 提取题号：/wiki/题目详解/1-两数之和 → 1
  // 兼容 /wiki/题目详解/128-最长连续序列；pathname 中文会被编码，先 decode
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

  // 是否题目详解页（而非专题总结/首页）
  // 注意：location.pathname 里的中文会被 URL 编码（%E9%A2%98...），需先 decode 再匹配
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
    refreshDoneBtn(id, btn);
    // 触发 progress-sync 重新合并 graph-visited，并通知 graph 重渲染
    window.dispatchEvent(new CustomEvent("nav", { detail: { url: window.location.pathname } }));
    // 也派发一个自定义事件，供 progress-sync 监听（若它未监听 nav）
    window.dispatchEvent(new CustomEvent("lc100:done-changed"));
  }

  function refreshDoneBtn(id, btn) {
    const done = isDone(id);
    btn.classList.toggle("done", done);
    btn.textContent = done ? "已学完（点击取消）" : "标记为已学完";
  }

  function buildBar(id) {
    injectStyle();
    const bar = document.createElement("div");
    bar.className = "lc-doc-actions";
    bar.id = "lc-doc-actions";

    const label = document.createElement("span");
    label.className = "lc-da-label";
    label.textContent = "这题：";
    bar.appendChild(label);

    // 标记学完
    const doneBtn = document.createElement("button");
    doneBtn.className = "lc-da-btn";
    refreshDoneBtn(id, doneBtn);
    doneBtn.addEventListener("click", () => toggleDone(id, doneBtn));
    bar.appendChild(doneBtn);

    // 去做题
    const practiceBtn = document.createElement("a");
    practiceBtn.className = "lc-da-btn primary";
    practiceBtn.href = `/static/practice/#${id}`;
    practiceBtn.setAttribute("data-router-ignore", "");
    practiceBtn.textContent = "去这题做题";
    bar.appendChild(practiceBtn);

    // 记笔记
    const noteBtn = document.createElement("a");
    noteBtn.className = "lc-da-btn";
    noteBtn.href = `/static/notes/#problem=${id}`;
    noteBtn.setAttribute("data-router-ignore", "");
    noteBtn.textContent = "记笔记";
    bar.appendChild(noteBtn);

    const spacer = document.createElement("span");
    spacer.className = "lc-da-spacer";
    bar.appendChild(spacer);

    const hint = document.createElement("span");
    hint.className = "lc-da-hint";
    hint.textContent = "标记后关系图谱会高亮此题，看板进度自动更新";
    bar.appendChild(hint);

    return bar;
  }

  function mount() {
    // 仅题目详解页注入
    if (!isProblemDoc()) return;
    const id = getProblemIdFromPath() || getProblemIdFromLink();
    if (!id) return; // 题目详解 index 页无题号，不注入

    // 已挂载则跳过（SPA 切页可能重跑）
    if (document.getElementById("lc-doc-actions")) {
      // 但题号可能变了（SPA 切到另一题），重建
      const existing = document.getElementById("lc-doc-actions");
      const newBar = buildBar(id);
      existing.replaceWith(newBar);
      return;
    }

    // 插入到 h1 之后（.page-header h1 或正文 h1）
    const h1 = document.querySelector(".page-header h1") || document.querySelector("h1");
    if (!h1) return;
    const bar = buildBar(id);
    h1.insertAdjacentElement("afterend", bar);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount);
  } else {
    // 延迟一帧，确保 Quartz 渲染完 h1
    requestAnimationFrame(mount);
  }
  window.addEventListener("spa-navigate", () => requestAnimationFrame(mount));
  window.addEventListener("popstate", () => requestAnimationFrame(mount));
})();