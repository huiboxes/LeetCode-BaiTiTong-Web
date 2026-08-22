// 力扣百题通 · 首页进度卡片
// 读 localStorage 的 lc100:progress:{id}，在首页渲染迷你看板 + 跳转入口
// SPA 切页后重新渲染（首页是内容页，会被 Quartz SPA 重建）
(function () {
  const INDEX_URL = "/static/problems/index.json";
  let INDEX = null;

  async function loadIndex() {
    if (INDEX) return INDEX;
    try {
      const r = await fetch(INDEX_URL);
      if (r.ok) INDEX = await r.json();
    } catch {}
    return INDEX;
  }

  function loadProgress(id) {
    try { return JSON.parse(localStorage.getItem(`lc100:progress:${id}`) || "null"); } catch { return null; }
  }

  async function render() {
    const mount = document.getElementById("lc100-home-progress");
    if (!mount) return;
    const idx = await loadIndex();
    const probs = (idx && idx.problems) || [];
    if (!probs.length) { mount.innerHTML = ""; return; }

    let ac = 0, attempted = 0;
    const byDiff = { Easy: { ac: 0, total: 0 }, Medium: { ac: 0, total: 0 }, Hard: { ac: 0, total: 0 } };
    for (const p of probs) {
      const prog = loadProgress(p.id);
      byDiff[p.difficulty] && byDiff[p.difficulty].total++;
      if (prog && prog.ac) { ac++; byDiff[p.difficulty] && byDiff[p.difficulty].ac++; }
      if (prog) attempted++;
    }
    const total = probs.length;
    const rate = total ? Math.round((ac / total) * 100) : 0;
    const t = (k) => (window.LCI18n ? window.LCI18n.t(k) : k);
    const diffLabel = (d) => (window.LCI18n ? window.LCI18n.difficulty(d) : d);

    // 空状态：还没做过任何题，显示引导而非全 0 数字
    if (ac === 0 && attempted === 0) {
      mount.innerHTML = `
        <div style="padding:1rem 1.2rem;background:#f0f4f8;border:1px solid #d4e0ea;border-radius:8px;margin:1rem 0">
          <div style="font-weight:600;color:#284b63;margin-bottom:0.3rem">${t("home.emptyTitle")}</div>
          <p style="margin:0.3rem 0;color:#555;font-size:0.85rem;line-height:1.6">${t("home.emptyBody")}</p>
          <div style="margin-top:0.6rem;display:flex;gap:0.5rem;flex-wrap:wrap">
            <a href="/static/practice/?id=1" style="display:inline-block;padding:0.4rem 0.9rem;background:#284b63;color:#fff;border-radius:6px;text-decoration:none;font-size:0.85rem">${t("home.emptyStartBtn")}</a>
            <a href="/static/dashboard/" style="display:inline-block;padding:0.4rem 0.9rem;background:#fff;color:#284b63;border:1px solid #d4e0ea;border-radius:6px;text-decoration:none;font-size:0.85rem">${t("home.emptyDashboardBtn")}</a>
          </div>
        </div>`;
      return;
    }

    mount.innerHTML = `
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:0.8rem;margin:1rem 0">
        <div style="text-align:center;padding:0.8rem;background:#fafafa;border-radius:6px">
          <div style="font-size:1.5rem;font-weight:700;color:#284b63">${ac}/${total}</div>
          <div style="font-size:0.75rem;color:#777">${t("home.statPassed")}</div>
        </div>
        <div style="text-align:center;padding:0.8rem;background:#fafafa;border-radius:6px">
          <div style="font-size:1.5rem;font-weight:700;color:#284b63">${rate}%</div>
          <div style="font-size:0.75rem;color:#777">${t("home.statPassRate")}</div>
        </div>
        <div style="text-align:center;padding:0.8rem;background:#fafafa;border-radius:6px">
          <div style="font-size:1.5rem;font-weight:700;color:#284b63">${attempted}</div>
          <div style="font-size:0.75rem;color:#777">${t("home.statAttempted")}</div>
        </div>
        <div style="text-align:center;padding:0.8rem;background:#fafafa;border-radius:6px">
          <div style="font-size:1.5rem;font-weight:700;color:#ef6c00">${byDiff.Hard.ac}/${byDiff.Hard.total}</div>
          <div style="font-size:0.75rem;color:#777">${t("home.statHard")}</div>
        </div>
      </div>
      <div style="display:flex;gap:0.5rem;flex-wrap:wrap;font-size:0.82rem;margin:0.3rem 0 0.6rem">
        ${["Easy", "Medium", "Hard"].map((d) => {
          const s = byDiff[d];
          return `<span style="color:#555">${diffLabel(d)} ${s.ac}/${s.total}</span>`;
        }).join('<span style="color:#ccc">·</span>')}
      </div>
      <p style="margin:0.6rem 0 0"><a href="/static/dashboard/" style="display:inline-block;padding:0.4rem 0.9rem;background:#284b63;color:#fff;border-radius:6px;text-decoration:none;font-size:0.85rem">${t("home.viewDashboard")}</a></p>
    `;
  }

  function boot() {
    render();
    // SPA 切页后重新渲染（Quartz 在 document 上派发 "nav"，bubbles=false）
    document.addEventListener("nav", render);
    window.addEventListener("popstate", render);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();