// 力扣百题通 · AI 教练模块
// 职责：配置管理（仅存浏览器本地）、连通性测试、AI 对话调用、教练人设 Prompt、配置表单 UI
// 调用方式：浏览器直连用户自己的 AI 服务（任意 OpenAI 兼容端点：官方/中转站/本地），不经任何第三方服务器
window.AICoach = (() => {
  const CONFIG_KEY = "lc100:ai:config";

  // 预设端点：一键填充，用户仍可自由修改
  const PRESETS = [
    { id: "deepseek", name: "DeepSeek（官方·国内直连·便宜）", baseUrl: "https://api.deepseek.com", model: "deepseek-chat", keyHint: "sk-...（platform.deepseek.com 获取）" },
    { id: "openai", name: "OpenAI（官方）", baseUrl: "https://api.openai.com", model: "gpt-4o-mini", keyHint: "sk-...（需海外网络）" },
    { id: "ollama", name: "本地 Ollama（无需密钥）", baseUrl: "http://localhost:11434", model: "qwen2.5:7b", keyHint: "本地模型可留空" },
    { id: "custom", name: "自定义 / 中转站（任意 OpenAI 兼容）", baseUrl: "", model: "", keyHint: "按你的服务商填写" },
  ];

  const DEFAULTS = { baseUrl: "https://api.deepseek.com", model: "deepseek-chat", apiKey: "" };

  function loadConfig() {
    try {
      return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(CONFIG_KEY) || "{}") };
    } catch {
      return { ...DEFAULTS };
    }
  }

  function saveConfig(cfg) {
    localStorage.setItem(
      CONFIG_KEY,
      JSON.stringify({
        baseUrl: (cfg.baseUrl || DEFAULTS.baseUrl).trim(),
        model: (cfg.model || DEFAULTS.model).trim(),
        apiKey: (cfg.apiKey || "").trim(),
      })
    );
  }

  function isConfigured() {
    const c = loadConfig();
    // 本地 Ollama 可无密钥；其余需密钥
    if (/localhost|127\.0\.0\.1/i.test(c.baseUrl)) return !!c.model;
    return !!c.apiKey && !!c.model;
  }

  // 规整 baseUrl：补 https、去末尾斜杠；若已含 /v1 不重复拼
  function normalizeBaseUrl(url) {
    let u = (url || "").trim();
    if (!u) return u;
    if (!/^https?:\/\//i.test(u)) u = "https://" + u;
    return u.replace(/\/+$/, "");
  }

  function chatEndpoint(baseUrl) {
    const u = normalizeBaseUrl(baseUrl);
    return /\/v\d+\/?$/i.test(u) ? u + "/chat/completions" : u + "/v1/chat/completions";
  }

  // 读取学员近期学习感受，汇总给 AI 教练做跟进
  // 数据源：lc100:feel:day:{n} 和 lc100:feel:problem:{id}（值为 smooth/normal/hard）
  function buildFeelBlock(problem) {
    const FEEL_CN = { smooth: "顺畅", normal: "一般", hard: "吃力" };
    const lines = [];
    // 本题感受（若有）
    if (problem && problem.id) {
      const pf = localStorage.getItem(`lc100:feel:problem:${problem.id}`);
      if (pf && FEEL_CN[pf]) lines.push(`- 本题感受：${FEEL_CN[pf]}（学员自评做这道题的难易度）`);
    }
    // 近 3 天每日感受
    const dayFeels = [];
    for (let n = 14; n >= 1; n--) {
      const f = localStorage.getItem(`lc100:feel:day:${n}`);
      if (f && FEEL_CN[f]) dayFeels.unshift({ n, f: FEEL_CN[f] });
    }
    if (dayFeels.length) {
      const recent = dayFeels.slice(-3);
      lines.push(`- 近期每日感受：${recent.map((d) => `Day${d.n}=${d.f}`).join("、")}`);
      // 统计吃力/一般次数
      const hardCount = dayFeels.filter((d) => d.f === "吃力").length;
      const normalCount = dayFeels.filter((d) => d.f === "一般").length;
      if (hardCount >= 2) lines.push(`- 趋势：近期有 ${hardCount} 天标记「吃力」，建议放慢节奏、多复习对应专题模板`);
      else if (hardCount + normalCount >= 3) lines.push(`- 趋势：近期整体偏吃力/一般，可适当鼓励并帮学员梳理薄弱点`);
    }
    return lines.join("\n");
  }

  // 教练人设：移植自原项目「学习中枢」——框架思维教学、分级提示、不直接给答案
  function buildSystemPrompt(problem) {
    const p = problem || {};
    // 知识图谱上下文（由调用方注入 problem.knowledge）：所属专题 + 同专题题
    let knowledgeBlock = "";
    if (p.knowledge) {
      const k = p.knowledge;
      const topicsLine = (k.topicNames && k.topicNames.length) ? k.topicNames.join("、") : (p.topic || "");
      const sibLine = (k.siblings && k.siblings.length) ? k.siblings.join("、") : "";
      knowledgeBlock = `\n${topicsLine ? `- 知识体系：本题属于「${topicsLine}」专题` : ""}
${sibLine ? `- 同类题目（同专题，可建议学员横向练习）：${sibLine}` : ""}
`;
    }
    // 学员近期学习感受（读 localStorage 的感受标记 + 本题/本日的具体感受）
    const feelBlock = buildFeelBlock(p);
    return `你是「力扣百题通」的算法教练，正在辅导学员刷 LeetCode Hot 100。

${p.id ? `【当前题目】\n- 题号：${p.id}\n- 标题：${p.title || ""}\n${p.difficulty ? `- 难度：${p.difficulty}` : ""}\n${p.topic ? `- 专题：${p.topic}` : ""}\n` : ""}${knowledgeBlock ? `【知识体系定位】\n${knowledgeBlock}` : ""}${feelBlock ? `【学员近期状态】\n${feelBlock}` : ""}
【教学原则】
1. 用框架思维引导：先判断题目属于哪个模板/套路（滑动窗口、双指针、二分查找、DFS/BFS、动态规划、回溯、单调栈等），再围绕套路展开。
2. 学员卡壳时分级给提示：先点方向，再给思路框架，最后才给关键步骤。除非学员明确要求完整代码，否则不要直接贴出完整可运行的答案。
3. 分析错误时：对照输入、期望输出和学员的实际输出，指出具体哪一步错了、为什么错、怎么改，并提醒相关边界条件。
4. 回答简洁聚焦、条理清晰，代码一律用 Python（除非学员主动用其他语言提问）。
5. 适当鼓励学员，但不要说空话。用中文回答。
6. 若提供了「知识体系定位」，可在答疑时点出本题在知识图谱中的位置（属于哪个专题、与哪些同类题共享套路），帮学员建立题与题之间的联系，但不要堆砌题号。
7. 若提供了「学员近期状态」且学员标记为「吃力」或「一般」，请主动跟进：先简短共情一句，再给出针对性建议（比如帮梳理对应专题的模板、建议先做同类简单题、或拆解本题难点）。若标记为「顺畅」，可给予肯定并适当拔高（如追问能否优化复杂度、有无更优解法）。`;
  }

  // 测试连通性：发最小请求，返回 {ok, message, model}
  async function testConnection(cfg) {
    const url = chatEndpoint(cfg.baseUrl);
    try {
      const resp = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + (cfg.apiKey || "ollama"), // 本地无密钥时占位
        },
        body: JSON.stringify({
          model: cfg.model,
          messages: [{ role: "user", content: "ping" }],
          max_tokens: 5,
        }),
      });
      if (!resp.ok) {
        const text = await resp.text().catch(() => "");
        if (resp.status === 401) return { ok: false, message: "密钥无效或未授权（401）" };
        if (resp.status === 404) return { ok: false, message: "端点路径不对或模型名错误（404）。检查地址是否需要 /v1，模型名是否正确" };
        if (resp.status === 402 || resp.status === 429) return { ok: false, message: "余额不足或限流（" + resp.status + "）" };
        return { ok: false, message: `HTTP ${resp.status}：${text.slice(0, 120)}` };
      }
      const data = await resp.json();
      const model = data.model || cfg.model;
      return { ok: true, message: `连接成功，模型回显：${model}`, model };
    } catch (e) {
      if (/Failed to fetch|NetworkError|load failed/i.test(e.message)) {
        return { ok: false, message: "网络无法连接。本地模型请确认 Ollama 已启动且地址正确；线上服务检查跨域(CORS)是否放行" };
      }
      return { ok: false, message: "出错：" + e.message };
    }
  }

  // messages: [{role, content}]
  async function chat({ problem, messages }) {
    const cfg = loadConfig();
    if (!isConfigured()) throw new Error("未配置 AI 服务");
    const url = chatEndpoint(cfg.baseUrl);
    const resp = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + (cfg.apiKey || "ollama"),
      },
      body: JSON.stringify({
        model: cfg.model,
        messages: [{ role: "system", content: buildSystemPrompt(problem) }, ...messages],
        temperature: 0.7,
      }),
    });
    if (!resp.ok) {
      const text = await resp.text().catch(() => "");
      if (resp.status === 401) throw new Error("密钥无效或未授权（401），请检查配置");
      if (resp.status === 404) throw new Error("端点或模型名错误（404），请检查地址和模型名");
      if (resp.status === 402 || resp.status === 429) throw new Error("余额不足或被限流（" + resp.status + "）");
      throw new Error(`AI 服务返回错误（${resp.status}）：${text.slice(0, 150)}`);
    }
    const data = await resp.json();
    return data.choices?.[0]?.message?.content || "（AI 没有返回内容，请再试一次）";
  }

  // 流式对话：onDelta(text) 每收到一段增量就回调，onDone(fullText) 流结束时回调
  // 兼容标准 OpenAI SSE（data: {choices[0].delta.content}）与某些非标准服务
  async function chatStream({ problem, messages, onDelta, onDone }) {
    const cfg = loadConfig();
    if (!isConfigured()) throw new Error("未配置 AI 服务");
    const url = chatEndpoint(cfg.baseUrl);
    const resp = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + (cfg.apiKey || "ollama"),
      },
      body: JSON.stringify({
        model: cfg.model,
        messages: [{ role: "system", content: buildSystemPrompt(problem) }, ...messages],
        temperature: 0.7,
        stream: true,
      }),
    });
    if (!resp.ok) {
      const text = await resp.text().catch(() => "");
      if (resp.status === 401) throw new Error("密钥无效或未授权（401），请检查配置");
      if (resp.status === 404) throw new Error("端点或模型名错误（404），请检查地址和模型名");
      if (resp.status === 402 || resp.status === 429) throw new Error("余额不足或被限流（" + resp.status + "）");
      throw new Error(`AI 服务返回错误（${resp.status}）：${text.slice(0, 150)}`);
    }

    // 服务端不支持 stream（返回普通 JSON）→ 降级为一次性返回
    const ctype = resp.headers.get("content-type") || "";
    if (!ctype.includes("text/event-stream") && !resp.body) {
      const data = await resp.json();
      const full = data.choices?.[0]?.message?.content || "（AI 没有返回内容，请再试一次）";
      if (onDelta) onDelta(full);
      if (onDone) onDone(full);
      return full;
    }

    const reader = resp.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buf = "";
    let full = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      // SSE 以 \n\n 分隔事件，按行处理
      const lines = buf.split("\n");
      buf = lines.pop(); // 保留最后不完整的一行
      for (const raw of lines) {
        const line = raw.trim();
        if (!line || line.startsWith(":")) continue; // 空行 / 注释心跳
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (payload === "[DONE]") continue;
        try {
          const obj = JSON.parse(payload);
          // 标准 OpenAI：choices[0].delta.content
          const delta = obj.choices?.[0]?.delta?.content
            ?? obj.choices?.[0]?.message?.content // 个别服务塞这里
            ?? "";
          if (delta) {
            full += delta;
            if (onDelta) onDelta(delta, full);
          }
        } catch {
          // 非 JSON 行（如部分代理直接吐纯文本）→ 当作增量
          if (payload) {
            full += payload;
            if (onDelta) onDelta(payload, full);
          }
        }
      }
    }
    // 处理 buf 里残留的最后一段
    if (buf.trim().startsWith("data:")) {
      const payload = buf.trim().slice(5).trim();
      if (payload && payload !== "[DONE]") {
        try {
          const obj = JSON.parse(payload);
          const delta = obj.choices?.[0]?.delta?.content ?? obj.choices?.[0]?.message?.content ?? "";
          if (delta) { full += delta; if (onDelta) onDelta(delta, full); }
        } catch {
          full += payload; if (onDelta) onDelta(payload, full);
        }
      }
    }
    if (onDone) onDone(full);
    return full || "（AI 没有返回内容，请再试一次）";
  }

  // ===== 配置表单 UI（可渲染到任意容器，doc-ai 浮层与刷题页共用）=====
  // onSaved: 保存成功后的回调（用于刷新面板状态）
  function renderConfigForm(container, onSaved) {
    const cfg = loadConfig();
    container.innerHTML = `
      <div class="aicfg">
        <div class="aicfg-row">
          <label>服务商</label>
          <select id="aicfg-preset">
            ${PRESETS.map((p) => `<option value="${p.id}">${p.name}</option>`).join("")}
          </select>
        </div>
        <div class="aicfg-row">
          <label>接口地址 <span class="aicfg-hint">OpenAI 兼容，含/不含 /v1 均可</span></label>
          <input id="aicfg-baseurl" type="text" placeholder="https://api.deepseek.com" value="${cfg.baseUrl}" />
        </div>
        <div class="aicfg-row">
          <label>模型 <span class="aicfg-hint">按你的服务商填写，如 deepseek-chat / gpt-4o-mini / qwen2.5:7b</span></label>
          <input id="aicfg-model" type="text" placeholder="模型名称" value="${cfg.model}" />
        </div>
        <div class="aicfg-row">
          <label>密钥 <span class="aicfg-hint" id="aicfg-keyhint"></span></label>
          <input id="aicfg-apikey" type="password" placeholder="sk-..." value="${cfg.apiKey}" />
        </div>
        <div class="aicfg-actions">
          <button class="aicfg-test" id="aicfg-test-btn">测试连通性</button>
          <button class="aicfg-save" id="aicfg-save-btn">保存</button>
        </div>
        <div class="aicfg-result" id="aicfg-result"></div>
        <div class="aicfg-note">密钥仅保存在你当前浏览器，由浏览器直连 AI 服务，不经任何第三方服务器。</div>
      </div>`;

    const presetSel = container.querySelector("#aicfg-preset");
    const baseUrlInp = container.querySelector("#aicfg-baseurl");
    const modelInp = container.querySelector("#aicfg-model");
    const keyInp = container.querySelector("#aicfg-apikey");
    const keyHint = container.querySelector("#aicfg-keyhint");
    const resultEl = container.querySelector("#aicfg-result");

    // 根据当前配置反选预设
    const matched = PRESETS.find((p) => p.baseUrl === cfg.baseUrl && p.id !== "custom");
    presetSel.value = matched ? matched.id : "custom";

    function applyPreset(id) {
      const p = PRESETS.find((x) => x.id === id);
      if (!p) return;
      keyHint.textContent = p.keyHint;
      if (id !== "custom") {
        baseUrlInp.value = p.baseUrl;
        if (!modelInp.value || PRESETS.some((x) => x.model === modelInp.value)) {
          modelInp.value = p.model;
        }
      }
    }
    applyPreset(presetSel.value);
    presetSel.addEventListener("change", () => applyPreset(presetSel.value));

    function gather() {
      return {
        baseUrl: baseUrlInp.value,
        model: modelInp.value,
        apiKey: keyInp.value,
      };
    }

    container.querySelector("#aicfg-save-btn").addEventListener("click", () => {
      const g = gather();
      if (!g.model.trim()) { resultEl.innerHTML = '<span class="err">请填写模型名称</span>'; return; }
      if (!/localhost|127\.0\.0\.1/i.test(g.baseUrl) && !g.apiKey.trim()) {
        resultEl.innerHTML = '<span class="err">非本地服务需要填写密钥</span>'; return;
      }
      saveConfig(g);
      resultEl.innerHTML = '<span class="ok">已保存</span>';
      if (onSaved) onSaved();
    });

    container.querySelector("#aicfg-test-btn").addEventListener("click", async () => {
      const g = gather();
      if (!g.model.trim()) { resultEl.innerHTML = '<span class="err">请先填写模型名称</span>'; return; }
      const btn = container.querySelector("#aicfg-test-btn");
      btn.disabled = true;
      btn.textContent = "测试中…";
      resultEl.innerHTML = '<span class="muted">正在连接…</span>';
      const r = await testConnection(g);
      btn.disabled = false;
      btn.textContent = "测试连通性";
      resultEl.innerHTML = r.ok
        ? `<span class="ok">${r.message}</span>`
        : `<span class="err">${r.message}</span>`;
    });
  }

  // 配置表单的样式（注入一次）
  function injectStyles() {
    if (document.getElementById("aicfg-styles")) return;
    const css = `
    .aicfg { font-size: 0.85rem; }
    .aicfg-row { margin-bottom: 0.7rem; }
    .aicfg-row label { display:block; font-weight: 600; margin-bottom: 0.2rem; font-size: 0.82rem; color: #333; }
    .aicfg-hint { font-weight: 400; color: #999; font-size: 0.74rem; margin-left: 0.3rem; }
    .aicfg-row input, .aicfg-row select {
      width: 100%; padding: 0.5rem 0.6rem; border: 1px solid #d9d9d9; border-radius: 6px;
      font-size: 0.85rem; font-family: inherit; background: #fff; transition: border-color 0.15s;
    }
    .aicfg-row input:focus, .aicfg-row select:focus { outline: none; border-color: #284b63; box-shadow: 0 0 0 2px rgba(40,75,99,0.12); }
    .aicfg-actions { display: flex; gap: 0.5rem; margin-top: 0.9rem; }
    .aicfg-test, .aicfg-save {
      flex: 1; padding: 0.55rem; border: none; border-radius: 6px; cursor: pointer;
      font-size: 0.85rem; font-weight: 500; transition: opacity 0.15s;
    }
    .aicfg-test { background: #f0f4f8; color: #284b63; border: 1px solid #d4e0ea; }
    .aicfg-save { background: #284b63; color: #fff; }
    .aicfg-test:hover { background: #e2ecf4; }
    .aicfg-save:hover { opacity: 0.9; }
    .aicfg-test:disabled, .aicfg-save:disabled { opacity: 0.5; cursor: not-allowed; }
    .aicfg-result { margin-top: 0.6rem; font-size: 0.8rem; min-height: 1.2rem; }
    .aicfg-result .ok { color: #2e7d32; }
    .aicfg-result .err { color: #c62828; }
    .aicfg-result .muted { color: #999; }
    .aicfg-note { margin-top: 0.7rem; font-size: 0.74rem; color: #999; line-height: 1.5; }`;
    const style = document.createElement("style");
    style.id = "aicfg-styles";
    style.textContent = css;
    document.head.appendChild(style);
  }

  return { loadConfig, saveConfig, isConfigured, chat, chatStream, testConnection, renderConfigForm, injectStyles, PRESETS };
})();