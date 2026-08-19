// 力扣百题通 · AI 教练模块
// 职责：密钥配置管理（仅存浏览器本地）、AI 对话调用、教练人设 Prompt 构建
// 调用方式：浏览器直连用户自己的 AI 服务（DeepSeek / OpenAI 及兼容接口），不经过任何中间服务器
window.AICoach = (() => {
  const CONFIG_KEY = "lc100:ai:config";
  const DEFAULTS = {
    baseUrl: "https://api.deepseek.com",
    model: "deepseek-chat",
    apiKey: "",
  };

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
    return !!loadConfig().apiKey;
  }

  // 教练人设：移植自原项目「学习中枢」——框架思维教学、分级提示、不直接给答案
  function buildSystemPrompt(problem) {
    return `你是「力扣百题通」的算法教练，正在辅导学员刷 LeetCode Hot 100。

【当前题目】
- 题号：${problem.id}
- 标题：${problem.title}
- 难度：${problem.difficulty}
- 专题：${problem.topic}

【教学原则】
1. 用框架思维引导：先判断题目属于哪个模板/套路（滑动窗口、双指针、二分查找、DFS/BFS、动态规划、回溯、单调栈等），再围绕套路展开。
2. 学员卡壳时分级给提示：先点方向，再给思路框架，最后才给关键步骤。除非学员明确要求完整代码，否则不要直接贴出完整可运行的答案。
3. 分析错误时：对照输入、期望输出和学员的实际输出，指出具体哪一步错了、为什么错、怎么改，并提醒相关边界条件。
4. 回答简洁聚焦、条理清晰，代码一律用 Python（除非学员主动用其他语言提问）。
5. 适当鼓励学员，但不要说空话。用中文回答。`;
  }

  // messages: [{role: "user"|"assistant", content: string}]
  async function chat({ problem, messages }) {
    const cfg = loadConfig();
    if (!cfg.apiKey) throw new Error("未配置密钥");

    const resp = await fetch(cfg.baseUrl.replace(/\/+$/, "") + "/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + cfg.apiKey,
      },
      body: JSON.stringify({
        model: cfg.model,
        messages: [{ role: "system", content: buildSystemPrompt(problem) }, ...messages],
        temperature: 0.7,
      }),
    });

    if (!resp.ok) {
      const text = await resp.text().catch(() => "");
      if (resp.status === 401) throw new Error("密钥无效，请点右上角「设置」检查");
      if (resp.status === 402) throw new Error("AI 服务余额不足，请充值后再试");
      throw new Error(`AI 服务返回错误（${resp.status}）：${text.slice(0, 150)}`);
    }

    const data = await resp.json();
    return data.choices?.[0]?.message?.content || "（AI 没有返回内容，请再试一次）";
  }

  return { loadConfig, saveConfig, isConfigured, chat };
})();
