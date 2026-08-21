// 力扣百题通 · 学习进度同步到关系图谱
// 背景：@quartz-community/graph 用 canvas 渲染，节点颜色由 $e 函数决定：
//       已访问（在 localStorage "graph-visited" Set 里）→ tertiary 高亮色；未访问 → gray 灰色。
// 解法：把用户「已学完」的题（lc100:done:problem:{id}）映射到 graph 的 slug，
//       合并进 "graph-visited"，让已学完的题在图谱里高亮、未做的灰显，实现「图谱记录进度」。
//       只合并、不覆盖（保留 graph 自己记录的访问历史）。
(function () {
  if (window.__progressSynced) return;
  window.__progressSynced = true;

  const KNOWLEDGE_URL = "/static/problems/knowledge.json";
  let knowledge = null;

  async function loadKnowledge() {
    if (knowledge) return knowledge;
    try {
      const r = await fetch(KNOWLEDGE_URL);
      if (r.ok) knowledge = await r.json();
    } catch {}
    return knowledge;
  }

  // 题号 → graph slug（wiki/题目详解/{id}-{title}，与 graph-visited 存储格式一致）
  function buildSlugMap(k) {
    const map = {};
    if (!k || !k.problems) return map;
    for (const [id, p] of Object.entries(k.problems)) {
      if (p && p.title) {
        // graph-visited 存的是 Fu 归一化后的 slug，形如 "wiki/题目详解/1-两数之和"
        map[String(id)] = `wiki/题目详解/${id}-${p.title}`;
      }
    }
    return map;
  }

  // 把已学完的题合并进 graph-visited
  async function syncDoneToGraph() {
    const k = await loadKnowledge();
    if (!k) return;
    const slugMap = buildSlugMap(k);
    // 读现有 graph-visited
    let visited = [];
    try { visited = JSON.parse(localStorage.getItem("graph-visited") || "[]"); } catch {}
    const visitedSet = new Set(visited);
    let added = false;
    // 扫所有 done 标记
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith("lc100:done:problem:")) {
        const pid = key.slice("lc100:done:problem:".length);
        const slug = slugMap[String(pid)];
        if (slug && !visitedSet.has(slug)) {
          visitedSet.add(slug);
          added = true;
        }
      }
    }
    if (added) {
      localStorage.setItem("graph-visited", JSON.stringify(Array.from(visitedSet)));
      // 通知 graph 重新渲染（若当前页有 graph）
      window.dispatchEvent(new CustomEvent("nav", { detail: { url: window.location.pathname } }));
    }
  }

  // 首次运行 + SPA 切页后同步
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", syncDoneToGraph);
  } else {
    syncDoneToGraph();
  }
  // Quartz 在 document 上派发 "nav" 事件（bubbles=false，必须 document 监听）
  document.addEventListener("nav", syncDoneToGraph);
  // 文档页操作条点「标记学完」时立刻同步（同页内操作，不会触发 nav）
  window.addEventListener("lc100:done-changed", syncDoneToGraph);
})();