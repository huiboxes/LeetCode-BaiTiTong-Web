// 力扣百题通 · 文档页 AI 对话浮层
// 在每个 Quartz 文档页注入浮动按钮 + 侧滑面板，复用 ai-coach.js 的 BYOK 配置与 chat 能力
// 自动抓取当前页面标题/正文首段作为 AI 上下文
(function () {
  // 避免重复注入（Quartz SPA 切页可能重跑）
  if (window.__docAIInjected) return;
  window.__docAIInjected = true;

  const t = (k, v) => (window.LCI18n ? window.LCI18n.t(k, v) : k);

  // 语言切换时刷新静态标签（面板标题/tab/按钮/placeholder/FAB title）
  function refreshStaticLabels() {
    if (!panel) return;
    const head = panel.querySelector(".docai-head > span:first-child");
    if (head) head.textContent = t("docai.panelTitle");
    const close = panel.querySelector(".docai-close");
    if (close) close.title = t("docai.collapse");
    const tabChat = panel.querySelector(".docai-tab-chat");
    if (tabChat) tabChat.textContent = t("docai.tabChat");
    const tabCfg = panel.querySelector(".docai-tab-cfg");
    if (tabCfg) tabCfg.textContent = t("docai.tabConfig");
    const input = panel.querySelector(".docai-input");
    if (input) input.placeholder = t("docai.inputPlaceholder");
    const sendBtn = panel.querySelector(".docai-send");
    if (sendBtn && !sendBtn.disabled) sendBtn.textContent = t("docai.send");
    panel.querySelectorAll(".docai-quick button").forEach((b, i) => {
      const labels = ["docai.quickOutline", "docai.quickComplexity", "docai.quickBetter"];
      const qs = ["docai.quickOutlineQ", "docai.quickComplexityQ", "docai.quickBetterQ"];
      if (labels[i]) b.textContent = t(labels[i]);
      if (qs[i]) b.dataset.q = t(qs[i]);
    });
    const fab = document.querySelector(".docai-fab");
    if (fab) fab.title = t("docai.fabTitle");
    // 已渲染的消息角色名也刷新（不丢对话内容）
    panel.querySelectorAll(".docai-msg").forEach((el) => {
      const roleEl = el.querySelector(".docai-role");
      if (!roleEl) return;
      if (el.classList.contains("user")) roleEl.textContent = t("docai.roleUser");
      else roleEl.textContent = t("docai.roleCoach");
    });
  }

  if (window.LCI18n && window.LCI18n.onLangChange) {
    window.LCI18n.onLangChange(refreshStaticLabels);
  }

  // 等 marked / AICoach 就绪（ai-coach.js 在刷题页才引入，文档页需要自己加载）
  function loadScript(src) {
    return new Promise((resolve) => {
      const s = document.createElement("script");
      s.src = src;
      s.onload = resolve;
      s.onerror = resolve;
      document.head.appendChild(s);
    });
  }

  function loadStyle(href) {
    if (document.querySelector('link[href="' + href + '"]')) return;
    const l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = href;
    document.head.appendChild(l);
  }

  // 抓取当前页面上下文：标题 + 正文文本（截断）
  function getPageContext() {
    const titleEl = document.querySelector(".page-header h1, .article-title, h1");
    const title = titleEl ? titleEl.textContent.trim() : document.title;
    const bodyEl = document.querySelector(".markdown-preview-view, article, #quartz-body");
    let body = "";
    if (bodyEl) {
      body = bodyEl.innerText.replace(/\n{3,}/g, "\n\n").slice(0, 2500);
    }
    // 从 practice-link 或标题里提取题号
    const link = document.querySelector('a[href*="/static/practice/?id="]');
    let problemId = null;
    if (link) {
      const m = link.href.match(/id=(\d+)/);
      if (m) problemId = parseInt(m[1]);
    }
    return { title, body, problemId };
  }

  // 构造给 AI 的 problem 对象（复用 ai-coach.js 的 system prompt 格式）
  function buildProblem(ctx) {
    return {
      id: ctx.problemId || "",
      title: ctx.title,
      difficulty: "",
      topic: "",
    };
  }

  let chatHistory = [];
  let panel = null;

  function ensureDeps(cb) {
    if (window.AICoach && window.marked) return cb();
    loadStyle("/static/vendor/codemirror@5.65.16/theme/dracula.min.css");
    Promise.all([
      window.AICoach ? Promise.resolve() : loadScript("/static/ai-coach.js"),
      window.marked ? Promise.resolve() : loadScript("/static/vendor/marked@12.0.2/marked.min.js"),
    ]).then(cb);
  }

  function renderChat() {
    const box = panel.querySelector(".docai-messages");
    if (!chatHistory.length) {
      box.innerHTML = `<div style="color:#999;font-size:0.85rem">${t("docai.emptyHint")}</div>`;
      return;
    }
    box.innerHTML = chatHistory
      .map((m) => {
        const body = window.marked.parse(m.content, { breaks: true });
        const role = m.role === "user" ? t("docai.roleUser") : t("docai.roleCoach");
        return `<div class="docai-msg ${m.role}"><div class="docai-role">${role}</div><div class="docai-body">${body}</div></div>`;
      })
      .join("");
    box.scrollTop = box.scrollHeight;
  }

  function appendMsg(role, content) {
    chatHistory.push({ role, content });
    renderChat();
  }

  async function askAI(text) {
    if (!window.AICoach.isConfigured()) {
      openPanel();
      switchView("config");
      return;
    }
    if (!text.trim()) return;
    appendMsg("user", text);
    const ctx = getPageContext();
    const problem = buildProblem(ctx);
    // 首次提问时附带页面正文作为上下文
    let messages = chatHistory.slice(0, -1);
    if (messages.length === 0) {
      messages = [{ role: "user", content: `${t("docai.ctxPage")}\n${t("docai.ctxTitle")}${ctx.title}\n\n${t("docai.ctxSummary")}\n${ctx.body}\n\n${t("docai.ctxQuestion")}${text}` }];
      // 把这条上下文合并进历史，避免重复
      chatHistory[chatHistory.length - 1].content = messages[0].content;
    }
    const sendBtn = panel.querySelector(".docai-send");
    const input = panel.querySelector(".docai-input");
    input.value = "";
    sendBtn.disabled = true;
    sendBtn.textContent = t("docai.thinking");
    chatHistory.push({ role: "assistant", content: "" });
    const msgIdx = chatHistory.length - 1;
    renderChat();
    try {
      await window.AICoach.chatStream({
        problem,
        messages: chatHistory.slice(0, msgIdx),
        onDelta: (_delta, full) => {
          chatHistory[msgIdx].content = full;
          renderChat();
        },
      });
      if (!chatHistory[msgIdx].content) {
        chatHistory[msgIdx].content = t("docai.emptyReply");
        renderChat();
      }
    } catch (e) {
      chatHistory[msgIdx].content = t("docai.errorPrefix") + e.message;
      renderChat();
    } finally {
      sendBtn.disabled = false;
      sendBtn.textContent = t("docai.send");
    }
  }

  function openPanel() {
    if (panel) {
      panel.classList.add("open");
      refreshState();
      return;
    }
    buildPanel();
    panel.classList.add("open");
    refreshState();
  }

  function closePanel() {
    if (panel) panel.classList.remove("open");
  }

  // 切换：对话 / 配置 两个视图
  function switchView(view) {
    if (!panel) return;
    const chatView = panel.querySelector(".docai-main");
    const cfgView = panel.querySelector(".docai-config-wrap");
    const tabChat = panel.querySelector(".docai-tab-chat");
    const tabCfg = panel.querySelector(".docai-tab-cfg");
    if (view === "config") {
      chatView.style.display = "none";
      cfgView.style.display = "block";
      tabCfg.classList.add("active"); tabChat.classList.remove("active");
      window.AICoach.injectStyles();
      window.AICoach.renderConfigForm(cfgView.querySelector(".docai-config-body"), () => {
        // 保存后若已配置，切回对话
        if (window.AICoach.isConfigured()) switchView("chat");
        refreshState();
      });
    } else {
      cfgView.style.display = "none";
      chatView.style.display = "block";
      tabChat.classList.add("active"); tabCfg.classList.remove("active");
    }
  }

  function refreshState() {
    if (!panel) return;
    const configured = window.AICoach && window.AICoach.isConfigured();
    const tabCfg = panel.querySelector(".docai-tab-cfg");
    const chatView = panel.querySelector(".docai-main");
    // 未配置时默认进配置视图
    if (!configured) {
      switchView("config");
    } else if (chatView.style.display === "none") {
      switchView("chat");
    }
  }

  function buildPanel() {
    panel = document.createElement("div");
    panel.className = "docai-panel";
    panel.innerHTML = `
      <div class="docai-head">
        <span>${t("docai.panelTitle")}</span>
        <span class="docai-close" title="${t("docai.collapse")}">×</span>
      </div>
      <div class="docai-tabs">
        <span class="docai-tab docai-tab-chat active">${t("docai.tabChat")}</span>
        <span class="docai-tab docai-tab-cfg">${t("docai.tabConfig")}</span>
      </div>
      <div class="docai-main">
        <div class="docai-quick">
          <button data-q="${t("docai.quickOutlineQ")}">${t("docai.quickOutline")}</button>
          <button data-q="${t("docai.quickComplexityQ")}">${t("docai.quickComplexity")}</button>
          <button data-q="${t("docai.quickBetterQ")}">${t("docai.quickBetter")}</button>
        </div>
        <div class="docai-messages"></div>
        <div class="docai-input-row">
          <textarea class="docai-input" placeholder="${t("docai.inputPlaceholder")}"></textarea>
          <button class="docai-send">${t("docai.send")}</button>
        </div>
      </div>
      <div class="docai-config-wrap" style="display:none">
        <div class="docai-config-body"></div>
      </div>`;
    document.body.appendChild(panel);

    panel.querySelector(".docai-close").addEventListener("click", closePanel);
    panel.querySelector(".docai-tab-chat").addEventListener("click", () => switchView("chat"));
    panel.querySelector(".docai-tab-cfg").addEventListener("click", () => switchView("config"));
    panel.querySelectorAll(".docai-quick button").forEach((b) => {
      b.addEventListener("click", () => askAI(b.dataset.q));
    });
    const input = panel.querySelector(".docai-input");
    const sendBtn = panel.querySelector(".docai-send");
    sendBtn.addEventListener("click", () => askAI(input.value));
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        askAI(input.value);
      }
    });
    renderChat();
  }

  function buildButton() {
    const btn = document.createElement("div");
    btn.className = "docai-fab";
    btn.innerHTML = "AI";
    btn.title = t("docai.fabTitle");
    btn.addEventListener("click", () => {
      ensureDeps(() => {
        openPanel();
        refreshState();
      });
    });
    document.body.appendChild(btn);
  }

  // 注入样式
  function injectStyles() {
    if (document.getElementById("docai-style")) return; // 已注入（避免重复）
    const css = `
    .docai-fab {
      position: fixed; right: 1.4rem; bottom: 1.4rem; z-index: 90;
      width: 3rem; height: 3rem; border-radius: 50%; cursor: pointer;
      background: #284b63; color: #fff; font-size: 0.95rem; font-weight: 700;
      display: flex; align-items: center; justify-content: center;
      box-shadow: 0 4px 14px rgba(40,75,99,0.4); transition: transform 0.15s;
      user-select: none;
    }
    .docai-fab:hover { transform: scale(1.08); }
    .docai-panel {
      position: fixed; right: 1.4rem; bottom: 4.6rem; z-index: 91;
      width: 380px; max-width: 92vw; max-height: 70vh; display: none;
      flex-direction: column; background: #fff; border-radius: 12px;
      box-shadow: 0 8px 30px rgba(0,0,0,0.2); overflow: hidden;
      border: 1px solid #e5e5e5; font-family: -apple-system,"PingFang SC",sans-serif;
    }
    .docai-panel.open { display: flex; }
    .docai-head {
      display: flex; justify-content: space-between; align-items: center;
      padding: 0.7rem 0.9rem; background: #284b63; color: #fff; font-weight: 600; font-size: 0.95rem;
    }
    .docai-close { cursor: pointer; font-size: 1.3rem; line-height: 1; opacity: 0.85; }
    .docai-close:hover { opacity: 1; }
    .docai-tabs { display: flex; border-bottom: 1px solid #e5e5e5; background: #fafafa; }
    .docai-tab { flex: 1; text-align: center; padding: 0.55rem; cursor: pointer; font-size: 0.85rem; color: #888; border-bottom: 2px solid transparent; transition: color 0.15s; }
    .docai-tab.active { color: #284b63; font-weight: 600; border-bottom-color: #284b63; }
    .docai-tab:hover { color: #284b63; }
    .docai-config-wrap { padding: 0.8rem; overflow-y: auto; max-height: 60vh; }
    .docai-config-wrap .aicfg { padding: 0; }
    .docai-quick { display: flex; gap: 0.4rem; flex-wrap: wrap; padding: 0.6rem 0.8rem 0; }
    .docai-quick button {
      font-size: 0.76rem; padding: 0.28rem 0.6rem; border: 1px solid #d4e0ea;
      background: #f0f4f8; color: #284b63; border-radius: 5px; cursor: pointer;
    }
    .docai-quick button:hover { background: #e2ecf4; }
    .docai-messages {
      flex: 1; overflow-y: auto; padding: 0.7rem 0.8rem; min-height: 180px; max-height: 42vh;
      background: #fafafa; font-size: 0.85rem; line-height: 1.55;
    }
    .docai-msg { margin-bottom: 0.7rem; }
    .docai-role { font-size: 0.72rem; font-weight: 600; color: #888; margin-bottom: 0.15rem; }
    .docai-msg.user .docai-role { color: #284b63; }
    .docai-body pre { background: #2b2b2b; color: #f8f8f2; padding: 0.6rem; border-radius: 6px; overflow-x: auto; font-size: 0.78rem; }
    .docai-body code { font-family: "SF Mono",Menlo,monospace; font-size: 0.82em; }
    .docai-body p { margin: 0.3rem 0; }
    .docai-body ul,.docai-body ol { margin: 0.3rem 0; padding-left: 1.3rem; }
    .docai-input-row { display: flex; gap: 0.5rem; padding: 0.6rem 0.8rem; border-top: 1px solid #e5e5e5; }
    .docai-input {
      flex: 1; resize: none; height: 2.4rem; padding: 0.45rem 0.6rem; font-size: 0.85rem;
      border: 1px solid #e5e5e5; border-radius: 6px; font-family: inherit; line-height: 1.4;
    }
    .docai-send {
      padding: 0.3rem 0.9rem; border: none; border-radius: 6px; cursor: pointer;
      background: #284b63; color: #fff; font-size: 0.85rem; font-weight: 500;
    }
    .docai-send:disabled { opacity: 0.5; }
    @media (max-width: 600px) {
      .docai-panel { right: 0.5rem; left: 0.5rem; width: auto; bottom: 4.4rem; }
    }`;
    const style = document.createElement("style");
    style.id = "docai-style";
    style.textContent = css;
    document.head.appendChild(style);
  }

  function init() {
    injectStyles();
    // FAB 可能被 Quartz SPA 重渲染冲掉，先检查再建
    if (!document.querySelector(".docai-fab")) buildButton();
  }

  // Quartz SPA 切页时重置对话历史 + 确认 FAB 还在（不在则重建）
  // Quartz 在 document 上派发 "nav" 事件（bubbles=false，必须 document 监听）
  // 注意：Quartz 切页会清掉 head 里非 data-persist 的 <style>，故需重新注入样式
  document.addEventListener("nav", () => {
    chatHistory = [];
    if (panel) renderChat();
    injectStyles(); // 重新注入样式（被 Quartz head 清理掉了）
    if (!document.querySelector(".docai-fab")) buildButton();
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();