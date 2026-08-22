// 力扣百题通 · 多语言字典（中 / 英）
// 用法：
//   <script src="/static/i18n.js"></script>
//   LCI18n.t("practice.run")           // 取当前语言文案
//   LCI18n.curLang()                   // "zh" | "en"
//   LCI18n.applyStatic(document)       // 扫描 [data-i18n] 批量渲染静态文案
//   LCI18n.onLangChange(fn)            // 语言切换回调（重染页面）
//   LCI18n.setLang("en")               // 切换语言并触发回调
//
// HTML 静态文案标记：
//   <button data-i18n="practice.run">运行</button>
//   <input data-i18n-placeholder="practice.chatPlaceholder" />
//   <div data-i18n-title="practice.langSwitchTitle" title="..."></div>
//
// 语言切换器：顶栏注入 <select id="lc-lang-switch"> 或调用 LCI18n.setLang

(function () {
  const STORAGE_KEY = "lc-lang";
  const SUPPORTED = ["zh", "en"];

  const DICT = {
    zh: {
      // 顶栏 / 全站导航
      "nav.brand": "力扣百题通",
      "nav.knowledge": "知识库",
      "nav.practice": "做题",
      "nav.notes": "笔记",
      "nav.dashboard": "看板",
      "nav.lastViewed": "上次浏览",
      "nav.langSwitch": "切换语言",

      // 刷题页
      "practice.title": "在线刷题",
      "practice.pageTitle": "力扣百题通 · 在线刷题",
      "practice.run": "运行",
      "practice.reset": "重置代码",
      "practice.note": "记笔记",
      "practice.langSwitchTitle": "切换编程语言",
      "practice.editorLoading": "正在加载代码编辑器…",
      "practice.resultTitle": "运行结果",
      "practice.resultPlaceholder": "写好代码后点「运行」，自动生成测试用例验证你的解法是否正确。",
      "practice.tabChat": "对话",
      "practice.tabConfig": "设置",
      "practice.hint": "思路点拨",
      "practice.diagnose": "分析我的错误",
      "practice.explain": "讲讲这道题",
      "practice.review": "审查我的代码",
      "practice.chatPlaceholder": "向教练提问…（Enter 发送）",
      "practice.send": "发送",
      "practice.chatEmpty": "卡住了？点上面的快捷按钮，或直接输入问题。",
      "practice.passed": "✓ 已通过",

      // 判题结果
      "practice.verdictPass": "✓ 通过",
      "practice.verdictFail": "✗ 未通过",
      "practice.statusPass": "通过",
      "practice.statusWA": "答案错误",
      "practice.statusRE": "运行出错",
      "practice.statusCE": "代码有误",
      "practice.statusSkip": "已跳过",
      "practice.caseInput": "输入：",
      "practice.caseExpected": "期望：",
      "practice.caseActual": "你的输出：",
      "practice.caseError": "错误：",
      "practice.allPassed": "全部测试用例通过 ✓",
      "practice.running": "运行中…",
      "practice.progressLoading": "正在准备运行环境（首次稍慢，请稍候）…",
      "practice.progressStress": "正在验证你的代码：{current}/{total}…",

      // 降级视图
      "practice.unsupportedTitle": "这题暂未开放在线判题",
      "practice.unsupportedBody": "本站在线判题正在逐题开放中（目前已支持 5 题）。你可以先看题目详解掌握思路，或直接去 LeetCode 写代码提交。",
      "practice.viewWiki": "查看题目详解",
      "practice.goLeetCode": "前往 LeetCode 做题",
      "practice.problemFallback": "第 {id} 题",

      // LeetCode 跳转区
      "practice.javaUser": "Java 用户：",
      "practice.javaJumpBody": "本站在线运行支持 Python 与 JavaScript。Java 请前往",
      "practice.javaJumpTail": "做题，做完后可回此页标记完成。",
      "practice.markDone": "标记本题已完成",
      "practice.markDoneAlert": "已记录完成 ✓（保存在本地浏览器）",

      // 确认 / 提示
      "practice.resetConfirm": "重置为初始模板？当前代码会丢失。",

      // AI 教练
      "practice.aiNotConfigured": "AI 教练尚未配置",
      "practice.aiNotConfiguredBody": "卡壳时可以让教练给思路点拨、分析错误、审查代码。填入你自己的 AI 服务密钥即可启用（仅存本地浏览器，不经任何第三方）。",
      "practice.aiGoConfig": "去配置",
      "practice.aiThinking": "思考中…",
      "practice.aiEmptyReply": "（AI 没有返回内容，请再试一次）",
      "practice.aiErrorPrefix": "出错了：",
      "practice.roleUser": "我",
      "practice.roleCoach": "教练",

      // 代码模板注释
      "practice.tplWriteHere": "在这里写你的代码",
      "practice.tplInitHere": "在这里初始化",
      "practice.tplListNode": "// 链表节点已构造好（ListNode），直接用 head.next / head.val",
      "practice.tplTreeNode": "// 树节点已构造好（TreeNode），直接用 node.left / node.right / node.val",

      // 难度 / 题型徽章
      "difficulty.Easy": "简单",
      "difficulty.Medium": "中等",
      "difficulty.Hard": "困难",

      // 感受
      "feel.smooth": "顺畅",
      "feel.normal": "一般",
      "feel.hard": "吃力",

      // 笔记类型
      "noteType.day": "每日",
      "noteType.problem": "题目",
      "noteType.custom": "自定义",
      "noteType.dayFull": "每日笔记",
      "noteType.problemFull": "题目笔记",
      "noteType.customFull": "自定义笔记",
      "noteType.dayLabel": "每日笔记 · Day",
      "noteType.problemLabel": "题目笔记 · #",
      "noteType.customLabel": "自定义笔记",

      // 笔记页
      "notes.pageTitle": "力扣百题通 · 我的笔记",
      "notes.title": "我的笔记",
      "notes.searchPlaceholder": "搜索笔记标题/正文…",
      "notes.filterAll": "全部类型",
      "notes.filterDay": "每日笔记",
      "notes.filterProblem": "题目笔记",
      "notes.filterCustom": "自定义",
      "notes.new": "+ 新建笔记",
      "notes.titlePlaceholder": "笔记标题",
      "notes.delete": "删除",
      "notes.feelLabel": "整体感受：",
      "notes.statusLabel": "学习状态：",
      "notes.markDone": "标记为已学完",
      "notes.markDoneCancel": "已学完（点击取消）",
      "notes.tabEdit": "编辑",
      "notes.tabSplit": "编辑 + 预览",
      "notes.tabPreview": "预览",
      "notes.editorPlaceholder": "在这里记录你的思路、代码、感悟…支持 Markdown 格式，右侧自动渲染预览。",
      "notes.emptyTitle": "选一篇笔记开始记录",
      "notes.emptyBody1": "左侧选择已有笔记，或点「+ 新建笔记」开始。",
      "notes.emptyBody2": "每日笔记会预填当天专题模板（模板回顾、做题记录、今日总结），方便你结构化复盘。",
      "notes.emptyHint": "所有笔记自动保存在你的浏览器本地，可随进度一起导出备份。",
      "notes.newDialogTitle": "新建笔记 · 选择模板",
      "notes.tplBlankTitle": "空白笔记",
      "notes.tplBlank": "空白笔记（自由记录）",
      "notes.tplDayTitle": "每日笔记模板（14 天）",
      "notes.tplProblemTitle": "题目笔记模板",
      "notes.tplProblemHint": "做题时在题目页点「记笔记」会自动用此模板新建；也可在这里手动选一道题：",
      "notes.tplProblemBtn": "用题目模板新建",
      "notes.problemsLoading": "题库加载中…",
      "notes.listEmpty": "没有匹配的笔记。",
      "notes.listEmptyHint": "点「+ 新建笔记」开始记录。",
      "notes.dateNone": "未记录",
      "notes.untitled": "无标题",
      "notes.updatedAt": "更新于",
      "notes.unsaved": "未保存",
      "notes.saving": "编辑中…",
      "notes.saved": "已保存",
      "notes.previewEmpty": "（暂无内容）",
      "notes.deleteConfirmDay": "笔记",
      "notes.deleteConfirmProblem": "题目笔记",
      "notes.deleteConfirmCustom": "这篇笔记",
      "notes.deleteConfirmPrefix": "删除「",
      "notes.deleteConfirmSuffix": "」？此操作不可撤销。（删除后仍可从「新建笔记」重新用模板创建）",
      "notes.newNoteTitle": "新笔记",
      "notes.problemNoteSuffix": "笔记",
      "notes.problemNoteDefault": "题目笔记",

      // 笔记模板内容
      "tpl.coreIdea": "核心思路：",
      "tpl.codeImpl": "代码实现：",
      "tpl.complexity": "复杂度：",
      "tpl.mastery": "掌握程度：",
      "tpl.masteryOpts": "已掌握 / 复习中 / 没掌握",
      "tpl.insight": "感悟/易错点：",
      "tpl.date": "日期：",
      "tpl.goal": "学习目标：",
      "tpl.relatedPage": "相关知识页：",
      "tpl.dayH2_1": "一、今日模板回顾",
      "tpl.dayReviewHint": "（回顾今天专题的核心模板，用自己的话写一遍）",
      "tpl.dayH2_2": "二、做题记录",
      "tpl.dayH2_3": "三、今日总结",
      "tpl.dayNewTpl": "学到的新模板/技巧：",
      "tpl.dayDifficulty": "遇到的困难：",
      "tpl.dayLeftover": "遗留问题（需复习）：",
      "tpl.dayFeel": "整体感受：",
      "tpl.dayFeelOpts": "顺畅 / 一般 / 吃力",

      // 看板页
      "dashboard.pageTitle": "力扣百题通 · 学习看板",
      "dashboard.title": "学习看板",
      "dashboard.export": "导出进度",
      "dashboard.import": "导入进度",
      "dashboard.refresh": "刷新",
      "dashboard.secProgress": "总体进度",
      "dashboard.secDifficulty": "按难度分布",
      "dashboard.secTopicRate": "按题型通过率",
      "dashboard.topicHint": "绿色=掌握良好，橙色=待加强，红色=薄弱题型（结合通过率与错误次数综合判定）。",
      "dashboard.secWeak": "薄弱题型诊断",
      "dashboard.secRecent": "最近做题记录",
      "dashboard.secFeel": "学习感受趋势",
      "dashboard.feelHint": "每日「整体感受」与做题通过率对照，帮你发现「觉得吃力但实际通过率高」或「觉得顺畅却常出错」的偏差。",
      "dashboard.secNotes": "我的笔记",
      "dashboard.statPassed": "已通过",
      "dashboard.statPassRate": "总通过率",
      "dashboard.statAttempted": "尝试过",
      "dashboard.statFailed": "未通过",
      "dashboard.weakEmpty": "还没有足够的做题数据来诊断薄弱点。多刷几题、记录会自动累积。也可以先从「动态规划」「二叉树」「链表」这三个高频题型开始。",
      "dashboard.weakPassRate": "通过率",
      "dashboard.weakErrors": "累计错误",
      "dashboard.weakTimes": "次、尝试",
      "dashboard.weakTimesEnd": "次。",
      "dashboard.weakSuggest": "建议复习",
      "dashboard.weakSuggestTail": "，把模板和套路吃透再回来刷。",
      "dashboard.topicSummary": "专题总结",
      "dashboard.recentEmptyPre": "还没有做题记录。去",
      "dashboard.recentEmptyLink": "题目详解",
      "dashboard.recentEmptyPost": "挑一题开始吧。",
      "dashboard.thId": "题号",
      "dashboard.thTitle": "标题",
      "dashboard.thTopic": "题型",
      "dashboard.thDifficulty": "难度",
      "dashboard.thAttempts": "尝试",
      "dashboard.thStatus": "状态",
      "dashboard.thRecent": "最近",
      "dashboard.badgePass": "通过",
      "dashboard.badgeFail": "未通过",
      "dashboard.feelEmptyPre": "还没有记录学习感受。在",
      "dashboard.feelEmptyLink": "每日笔记",
      "dashboard.feelEmptyPost": "或做题页选择「顺畅/一般/吃力」，这里会显示趋势。",
      "dashboard.feelDaily": "每日感受",
      "dashboard.feelStatPre": "共记录",
      "dashboard.feelStatHard": "天，其中吃力",
      "dashboard.feelStatNormal": "天、一般",
      "dashboard.feelStatSmooth": "天、顺畅",
      "dashboard.feelStatEnd": "天。",
      "dashboard.feelDailyEmpty": "还没有每日感受记录。",
      "dashboard.feelProblemTitle": "题目感受分布",
      "dashboard.feelProblemEmpty": "还没有题目感受记录。",
      "dashboard.notesEmptyPre": "还没有笔记。去",
      "dashboard.notesEmptyLink": "我的笔记",
      "dashboard.notesEmptyPost": "开始记录吧（14 天每日笔记模板已为你准备好）。",
      "dashboard.notesStatTotal": "笔记总数",
      "dashboard.notesStatFilled": "已填写",
      "dashboard.notesStatProblem": "题目笔记",
      "dashboard.notesStatCustom": "自定义",
      "dashboard.notesThTitle": "标题",
      "dashboard.notesThType": "类型",
      "dashboard.notesThUpdated": "更新时间",
      "dashboard.notesManageAll": "管理全部笔记 →",
      "dashboard.exportDone": "已导出进度文件",
      "dashboard.importDonePre": "已导入",
      "dashboard.importDoneMid": "题进度",
      "dashboard.importDoneSep": "、",
      "dashboard.importDoneNotes": "篇笔记",
      "dashboard.importDoneTail": "，刷新中…",
      "dashboard.importFail": "导入失败：文件格式不对",
      "dashboard.welcomeTitle": "欢迎来到学习看板",
      "dashboard.welcomeBody1": "这里会自动记录你的做题进度、通过率和薄弱题型。做完一题回来看看，数据会自动更新（全部存在你的浏览器本地，可随时导出备份）。",
      "dashboard.welcomeBody2": "不知道从哪开始？建议从「两数之和」入门，或在「我的笔记」里按 14 天每日模板推进。",
      "dashboard.welcomeStartBtn": "从第 1 题开始",
      "dashboard.welcomeBrowseBtn": "浏览全部题目",
      "dashboard.welcomeNotesBtn": "我的笔记",

      // 文档页操作条
      "docbar.doneCancel": "已学完（点击取消）",
      "docbar.markDone": "标记为已学完",
      "docbar.bottomLabel": "学完了？",
      "docbar.topLabel": "这题：",
      "docbar.practice": "去这题做题",
      "docbar.note": "记笔记",
      "docbar.listLabel": "题单：",
      "docbar.prev": "‹ 上一题",
      "docbar.next": "下一题 ›",
      "docbar.hint": "标记后关系图谱会高亮此题，看板进度自动更新",

      // 文档页 AI 浮窗
      "docai.emptyHint": "看完这页有疑问？直接问教练。比如：这一段思路没看懂 / 这个解法复杂度多少 / 有没有更优解。",
      "docai.roleUser": "我",
      "docai.roleCoach": "教练",
      "docai.ctxPage": "【当前正在阅读的页面】",
      "docai.ctxTitle": "标题：",
      "docai.ctxSummary": "正文摘要：",
      "docai.ctxQuestion": "我的问题：",
      "docai.thinking": "思考中…",
      "docai.emptyReply": "（AI 没有返回内容，请再试一次）",
      "docai.errorPrefix": "出错了：",
      "docai.send": "发送",
      "docai.panelTitle": "AI 教练",
      "docai.collapse": "收起",
      "docai.tabChat": "对话",
      "docai.tabConfig": "设置",
      "docai.quickOutline": "梳理思路",
      "docai.quickOutlineQ": "这一页的核心思路是什么？用框架思维帮我梳理",
      "docai.quickComplexity": "分析复杂度",
      "docai.quickComplexityQ": "这个解法的时间和空间复杂度是多少？为什么",
      "docai.quickBetter": "更优解法",
      "docai.quickBetterQ": "有没有更优解法？和当前解法对比",
      "docai.inputPlaceholder": "针对本页提问…（Enter 发送）",
      "docai.fabTitle": "问问 AI 教练",

      // AI 教练配置（ai-coach.js）
      "ai.provider": "服务商",
      "ai.endpoint": "接口地址",
      "ai.endpointHint": "OpenAI 兼容，含/不含 /v1 均可",
      "ai.model": "模型",
      "ai.modelHint": "按你的服务商填写，如 deepseek-chat / gpt-4o-mini / qwen2.5:7b",
      "ai.apiKey": "密钥",
      "ai.testConn": "测试连通性",
      "ai.save": "保存",
      "ai.securityHint": "密钥仅保存在你当前浏览器，由浏览器直连 AI 服务，不经任何第三方服务器。",
      "ai.saveValidateModel": "请填写模型名称",
      "ai.saveValidateKey": "非本地服务需要填写密钥",
      "ai.saveSuccess": "已保存",
      "ai.testValidateModel": "请先填写模型名称",
      "ai.testing": "测试中…",
      "ai.connecting": "正在连接…",
      "ai.err401": "密钥无效或未授权（401）",
      "ai.err404": "端点路径不对或模型名错误（404）。检查地址是否需要 /v1，模型名是否正确",
      "ai.errRateLimitPre": "余额不足或限流（",
      "ai.errRateLimitPost": "）",
      "ai.connSuccess": "连接成功，模型回显：",
      "ai.errNetwork": "网络无法连接。本地模型请确认 Ollama 已启动且地址正确；线上服务检查跨域(CORS)是否放行",
      "ai.errPrefix": "出错：",
      "ai.notConfigured": "未配置 AI 服务",
      "ai.chatErr401": "密钥无效或未授权（401），请检查配置",
      "ai.chatErr404": "端点或模型名错误（404），请检查地址和模型名",
      "ai.chatErrRateLimitPre": "余额不足或被限流（",
      "ai.chatErrGenericPre": "AI 服务返回错误（",
      "ai.emptyReply": "（AI 没有返回内容，请再试一次）",

      // AI 服务商预设
      "ai.presetDeepSeek": "DeepSeek（官方·国内直连·便宜）",
      "ai.presetDeepSeekHint": "sk-...（platform.deepseek.com 获取）",
      "ai.presetOpenAI": "OpenAI（官方）",
      "ai.presetOpenAIHint": "sk-...（需海外网络）",
      "ai.presetOllama": "本地 Ollama（无需密钥）",
      "ai.presetOllamaHint": "本地模型可留空",
      "ai.presetCustom": "自定义 / 中转站（任意 OpenAI 兼容）",
      "ai.presetCustomHint": "按你的服务商填写",

      // 首页进度卡片
      "home.emptyTitle": "开始你的第一题",
      "home.emptyBody": "做完题后这里会显示你的通过率和薄弱题型。建议从「两数之和」入门，或按 14 天路线推进。",
      "home.emptyStartBtn": "从第 1 题开始",
      "home.emptyDashboardBtn": "学习看板",
      "home.statPassed": "已通过",
      "home.statPassRate": "通过率",
      "home.statAttempted": "尝试过",
      "home.statHard": "困难题",
      "home.viewDashboard": "查看学习看板 →",

      // 同类题推荐卡片
      "knowledge.cardTitle": "同类题推荐",
      "knowledge.cardDesc": "以下题目与本题同属一个专题，共享核心套路，建议横向练习巩固：",

      // 判题 worker 文案
      "worker.timeout": "运行超时",
      "worker.caseFixed": "示例测试",
      "worker.caseRandom": "随机测试 #",
      "worker.caseCheck": "代码检查",

      // AI 教练 system prompt（发给 AI 的指令，按用户语言切换）
      "ai.sysPersona": "你是「力扣百题通」的算法教练，正在辅导学员刷 LeetCode Hot 100。",
      "ai.sysCurrentProblem": "【当前题目】",
      "ai.sysFieldId": "题号：",
      "ai.sysFieldTitle": "标题：",
      "ai.sysFieldDifficulty": "难度：",
      "ai.sysFieldTopic": "专题：",
      "ai.sysKnowledge": "【知识体系定位】",
      "ai.sysStudentState": "【学员近期状态】",
      "ai.sysPrinciples": "【教学原则】",
      "ai.sysPrinciple1": "用框架思维引导：先判断题目属于哪个模板/套路（滑动窗口、双指针、二分查找、DFS/BFS、动态规划、回溯、单调栈等），再围绕套路展开。",
      "ai.sysPrinciple2": "学员卡壳时分级给提示：先点方向，再给思路框架，最后才给关键步骤。除非学员明确要求完整代码，否则不要直接贴出完整可运行的答案。",
      "ai.sysPrinciple3": "分析错误时：对照输入、期望输出和学员的实际输出，指出具体哪一步错了、为什么错、怎么改，并提醒相关边界条件。",
      "ai.sysPrinciple4": "回答简洁聚焦、条理清晰，代码一律用 Python（除非学员主动用其他语言提问）。",
      "ai.sysPrinciple5": "适当鼓励学员，但不要说空话。用中文回答。",
      "ai.sysPrinciple6": "若提供了「知识体系定位」，可在答疑时点出本题在知识图谱中的位置（属于哪个专题、与哪些同类题共享套路），帮学员建立题与题之间的联系，但不要堆砌题号。",
      "ai.sysPrinciple7": "若提供了「学员近期状态」且学员标记为「吃力」或「一般」，请主动跟进：先简短共情一句，再给出针对性建议（比如帮梳理对应专题的模板、建议先做同类简单题、或拆解本题难点）。若标记为「顺畅」，可给予肯定并适当拔高（如追问能否优化复杂度、有无更优解法）。",
      "ai.sysKnowledgePrefix": "知识体系：本题属于「",
      "ai.sysKnowledgeSuffix": "」专题",
      "ai.sysKnowledgeSame": "同类题目（同专题，可建议学员横向练习）：",
      "ai.sysFeelCurrent": "本题感受：",
      "ai.sysFeelExplain": "（学员自评做这道题的难易度）",
      "ai.sysFeelRecent": "近期每日感受：",
      "ai.sysTrendHard": "趋势：近期有",
      "ai.sysTrendHardTail": "天标记「吃力」，建议放慢节奏、多复习对应专题模板",
      "ai.sysTrendGeneral": "趋势：近期整体偏吃力/一般，可适当鼓励并帮学员梳理薄弱点",

      // 刷题页快捷动作提问（发给 AI）
      "practice.qaHintWithCodePre": "我正在做这道题，目前的代码是：",
      "practice.qaHintWithCodePost": "我卡住了，请给我思路点拨（先别给完整答案，提示方向和关键步骤即可）。",
      "practice.qaHintNoCode": "我正在做这道题，还没开始写代码，请给我思路点拨（先别给完整答案，提示方向和关键步骤即可）。",
      "practice.qaDiagCodePre": "我的代码是：",
      "practice.qaDiagCodePost": "请帮我审查一下有没有潜在问题。",
      "practice.qaDiagNoCode": "请帮我讲讲这道题常见的易错点和边界情况。",
      "practice.qaDiagJudgePre": "我的代码运行后结果如下：",
      "practice.qaDiagJudgeMid": "我的代码是：",
      "practice.qaDiagJudgePost": "请帮我分析错在哪里、怎么改。",
      "practice.qaExplain": "请帮我讲讲这道题：核心套路是什么、属于哪个模板、关键思路和易错点。先给思路框架，我试着自己写。",
      "practice.qaReviewWithCodePre": "我的代码是：",
      "practice.qaReviewWithCodePost": "请审查：时空复杂度、可优化点、代码风格、有没有更优解法。",
      "practice.qaReviewNoCode": "请讲讲这道题的最优解法、时空复杂度分析。",

      // 正文翻译按钮（Google Translate URL 方式）
      "pt.translate": "翻译正文",
      "pt.translateTitle": "用 Google 翻译把题解正文译成{lang}（新标签页打开）",
    },

    en: {
      // Top nav
      "nav.brand": "LeetCode BaiTiTong",
      "nav.knowledge": "Library",
      "nav.practice": "Practice",
      "nav.notes": "Notes",
      "nav.dashboard": "Dashboard",
      "nav.lastViewed": "Last viewed",
      "nav.langSwitch": "Switch language",

      // Practice page
      "practice.title": "Practice",
      "practice.pageTitle": "LeetCode BaiTiTong · Practice",
      "practice.run": "Run",
      "practice.reset": "Reset Code",
      "practice.note": "Note",
      "practice.langSwitchTitle": "Switch coding language",
      "practice.editorLoading": "Loading code editor…",
      "practice.resultTitle": "Result",
      "practice.resultPlaceholder": "Click “Run” after writing your code. We auto-generate test cases to verify your solution.",
      "practice.tabChat": "Chat",
      "practice.tabConfig": "Settings",
      "practice.hint": "Hint",
      "practice.diagnose": "Diagnose My Error",
      "practice.explain": "Explain This Problem",
      "practice.review": "Review My Code",
      "practice.chatPlaceholder": "Ask the coach… (Enter to send)",
      "practice.send": "Send",
      "practice.chatEmpty": "Stuck? Tap a quick action above, or type a question.",
      "practice.passed": "✓ Passed",

      // Judge results
      "practice.verdictPass": "✓ Accepted",
      "practice.verdictFail": "✗ Failed",
      "practice.statusPass": "Passed",
      "practice.statusWA": "Wrong Answer",
      "practice.statusRE": "Runtime Error",
      "practice.statusCE": "Compile Error",
      "practice.statusSkip": "Skipped",
      "practice.caseInput": "Input: ",
      "practice.caseExpected": "Expected: ",
      "practice.caseActual": "Your output: ",
      "practice.caseError": "Error: ",
      "practice.allPassed": "All test cases passed ✓",
      "practice.running": "Running…",
      "practice.progressLoading": "Preparing runtime (first run may be slower)…",
      "practice.progressStress": "Verifying your code: {current}/{total}…",

      // Unsupported fallback
      "practice.unsupportedTitle": "Online judging not yet available for this problem",
      "practice.unsupportedBody": "We're rolling out online judging problem by problem (5 supported so far). You can read the walkthrough first, or solve it directly on LeetCode.",
      "practice.viewWiki": "View Walkthrough",
      "practice.goLeetCode": "Solve on LeetCode",
      "practice.problemFallback": "Problem {id}",

      // LeetCode jump
      "practice.javaUser": "Java users: ",
      "practice.javaJumpBody": "This site runs Python and JavaScript in-browser. For Java, head to",
      "practice.javaJumpTail": " to solve it, then come back to mark it done.",
      "practice.markDone": "Mark as Done",
      "practice.markDoneAlert": "Marked done ✓ (saved in your browser)",

      // Confirm / prompts
      "practice.resetConfirm": "Reset to initial template? Your current code will be lost.",

      // AI coach
      "practice.aiNotConfigured": "AI coach not configured",
      "practice.aiNotConfiguredBody": "When stuck, the coach can give hints, diagnose errors, and review code. Enter your own AI service key to enable (stored locally in your browser only, no third party).",
      "practice.aiGoConfig": "Configure",
      "practice.aiThinking": "Thinking…",
      "practice.aiEmptyReply": "(AI returned no content, please try again)",
      "practice.aiErrorPrefix": "Error: ",
      "practice.roleUser": "Me",
      "practice.roleCoach": "Coach",

      // Code template comments
      "practice.tplWriteHere": "// Write your code here",
      "practice.tplInitHere": "// Initialize here",
      "practice.tplListNode": "// Linked-list node ready (ListNode), use head.next / head.val directly",
      "practice.tplTreeNode": "// Tree node ready (TreeNode), use node.left / node.right / node.val directly",

      // Difficulty badges
      "difficulty.Easy": "Easy",
      "difficulty.Medium": "Medium",
      "difficulty.Hard": "Hard",

      // Feelings
      "feel.smooth": "Smooth",
      "feel.normal": "OK",
      "feel.hard": "Tough",

      // Note types
      "noteType.day": "Daily",
      "noteType.problem": "Problem",
      "noteType.custom": "Custom",
      "noteType.dayFull": "Daily Note",
      "noteType.problemFull": "Problem Note",
      "noteType.customFull": "Custom Note",
      "noteType.dayLabel": "Daily Note · Day",
      "noteType.problemLabel": "Problem Note · #",
      "noteType.customLabel": "Custom Note",

      // Notes page
      "notes.pageTitle": "LeetCode BaiTiTong · My Notes",
      "notes.title": "My Notes",
      "notes.searchPlaceholder": "Search note title/content…",
      "notes.filterAll": "All types",
      "notes.filterDay": "Daily notes",
      "notes.filterProblem": "Problem notes",
      "notes.filterCustom": "Custom",
      "notes.new": "+ New Note",
      "notes.titlePlaceholder": "Note title",
      "notes.delete": "Delete",
      "notes.feelLabel": "Feel: ",
      "notes.statusLabel": "Status: ",
      "notes.markDone": "Mark as Done",
      "notes.markDoneCancel": "Done (click to undo)",
      "notes.tabEdit": "Edit",
      "notes.tabSplit": "Edit + Preview",
      "notes.tabPreview": "Preview",
      "notes.editorPlaceholder": "Record your thoughts, code, insights… Markdown supported, preview on the right.",
      "notes.emptyTitle": "Select a note to start",
      "notes.emptyBody1": "Pick one on the left, or click “+ New Note”.",
      "notes.emptyBody2": "Daily notes pre-fill that day's topic template (template recap, practice log, today's summary) for structured review.",
      "notes.emptyHint": "All notes auto-save to your browser locally and can be exported with your progress.",
      "notes.newDialogTitle": "New Note · Choose Template",
      "notes.tplBlankTitle": "Blank Note",
      "notes.tplBlank": "Blank note (free-form)",
      "notes.tplDayTitle": "Daily Note Template (14 days)",
      "notes.tplProblemTitle": "Problem Note Template",
      "notes.tplProblemHint": "Clicking “Note” on a problem page auto-creates one with this template; or pick a problem here:",
      "notes.tplProblemBtn": "New from Problem Template",
      "notes.problemsLoading": "Loading problems…",
      "notes.listEmpty": "No matching notes.",
      "notes.listEmptyHint": "Click “+ New Note” to start.",
      "notes.dateNone": "Not recorded",
      "notes.untitled": "Untitled",
      "notes.updatedAt": "Updated ",
      "notes.unsaved": "Not saved",
      "notes.saving": "Editing…",
      "notes.saved": "Saved",
      "notes.previewEmpty": "(empty)",
      "notes.deleteConfirmDay": "note",
      "notes.deleteConfirmProblem": "problem note",
      "notes.deleteConfirmCustom": "this note",
      "notes.deleteConfirmPrefix": "Delete “",
      "notes.deleteConfirmSuffix": "”? This cannot be undone. (You can still re-create from a template via “New Note”.)",
      "notes.newNoteTitle": "New note",
      "notes.problemNoteSuffix": " Note",
      "notes.problemNoteDefault": "Problem Note",

      // Note template content
      "tpl.coreIdea": "Core idea: ",
      "tpl.codeImpl": "Code: ",
      "tpl.complexity": "Complexity: ",
      "tpl.mastery": "Mastery: ",
      "tpl.masteryOpts": "Mastered / Reviewing / Not yet",
      "tpl.insight": "Insights / pitfalls: ",
      "tpl.date": "Date: ",
      "tpl.goal": "Goal: ",
      "tpl.relatedPage": "Related page: ",
      "tpl.dayH2_1": "1. Template Recap",
      "tpl.dayReviewHint": "(Recap today's core template in your own words)",
      "tpl.dayH2_2": "2. Practice Log",
      "tpl.dayH2_3": "3. Today's Summary",
      "tpl.dayNewTpl": "New templates / tricks learned: ",
      "tpl.dayDifficulty": "Difficulties: ",
      "tpl.dayLeftover": "Leftover (needs review): ",
      "tpl.dayFeel": "Feel: ",
      "tpl.dayFeelOpts": "Smooth / OK / Tough",

      // Dashboard
      "dashboard.pageTitle": "LeetCode BaiTiTong · Dashboard",
      "dashboard.title": "Dashboard",
      "dashboard.export": "Export",
      "dashboard.import": "Import",
      "dashboard.refresh": "Refresh",
      "dashboard.secProgress": "Overall Progress",
      "dashboard.secDifficulty": "By Difficulty",
      "dashboard.secTopicRate": "Pass Rate by Topic",
      "dashboard.topicHint": "Green = strong, orange = needs work, red = weak topic (judged from pass rate + error count).",
      "dashboard.secWeak": "Weak Topic Diagnosis",
      "dashboard.secRecent": "Recent Practice",
      "dashboard.secFeel": "Feelings Trend",
      "dashboard.feelHint": "Daily “feel” vs pass rate, to spot gaps like “felt tough but high pass rate” or “felt smooth but frequent errors”.",
      "dashboard.secNotes": "My Notes",
      "dashboard.statPassed": "Passed",
      "dashboard.statPassRate": "Pass rate",
      "dashboard.statAttempted": "Attempted",
      "dashboard.statFailed": "Not passed",
      "dashboard.weakEmpty": "Not enough data to diagnose weak topics yet. Solve more problems and it accumulates. You could start with high-frequency topics: Dynamic Programming, Binary Tree, Linked List.",
      "dashboard.weakPassRate": "Pass rate",
      "dashboard.weakErrors": "errors",
      "dashboard.weakTimes": ", attempts ",
      "dashboard.weakTimesEnd": ".",
      "dashboard.weakSuggest": "Suggest reviewing",
      "dashboard.weakSuggestTail": " — master the templates and patterns before coming back.",
      "dashboard.topicSummary": "Topic Summary",
      "dashboard.recentEmptyPre": "No practice yet. Go to ",
      "dashboard.recentEmptyLink": "Walkthroughs",
      "dashboard.recentEmptyPost": " and pick one.",
      "dashboard.thId": "#",
      "dashboard.thTitle": "Title",
      "dashboard.thTopic": "Topic",
      "dashboard.thDifficulty": "Diff",
      "dashboard.thAttempts": "Tries",
      "dashboard.thStatus": "Status",
      "dashboard.thRecent": "Last",
      "dashboard.badgePass": "Pass",
      "dashboard.badgeFail": "Fail",
      "dashboard.feelEmptyPre": "No feelings recorded yet. Use ",
      "dashboard.feelEmptyLink": "daily notes",
      "dashboard.feelEmptyPost": " or pick Smooth/OK/Tough on the practice page to see trends here.",
      "dashboard.feelDaily": "Daily feelings",
      "dashboard.feelStatPre": "Recorded ",
      "dashboard.feelStatHard": " days — Tough ",
      "dashboard.feelStatNormal": ", OK ",
      "dashboard.feelStatSmooth": ", Smooth ",
      "dashboard.feelStatEnd": ".",
      "dashboard.feelDailyEmpty": "No daily feelings yet.",
      "dashboard.feelProblemTitle": "Per-problem feelings",
      "dashboard.feelProblemEmpty": "No per-problem feelings yet.",
      "dashboard.notesEmptyPre": "No notes yet. Go to ",
      "dashboard.notesEmptyLink": "My Notes",
      "dashboard.notesEmptyPost": " to start (a 14-day daily template is ready for you).",
      "dashboard.notesStatTotal": "Total notes",
      "dashboard.notesStatFilled": "Filled",
      "dashboard.notesStatProblem": "Problem notes",
      "dashboard.notesStatCustom": "Custom",
      "dashboard.notesThTitle": "Title",
      "dashboard.notesThType": "Type",
      "dashboard.notesThUpdated": "Updated",
      "dashboard.notesManageAll": "Manage all notes →",
      "dashboard.exportDone": "Progress file exported",
      "dashboard.importDonePre": "Imported ",
      "dashboard.importDoneMid": " problem progress",
      "dashboard.importDoneSep": ", ",
      "dashboard.importDoneNotes": " notes",
      "dashboard.importDoneTail": ", refreshing…",
      "dashboard.importFail": "Import failed: invalid file format",
      "dashboard.welcomeTitle": "Welcome to your dashboard",
      "dashboard.welcomeBody1": "This tracks your practice progress, pass rate, and weak topics. Check back after each problem — data updates automatically (all stored locally in your browser, exportable anytime).",
      "dashboard.welcomeBody2": "Not sure where to start? Try “Two Sum” first, or follow the 14-day daily template in My Notes.",
      "dashboard.welcomeStartBtn": "Start with Problem 1",
      "dashboard.welcomeBrowseBtn": "Browse all problems",
      "dashboard.welcomeNotesBtn": "My Notes",

      // Doc action bar
      "docbar.doneCancel": "Done (click to undo)",
      "docbar.markDone": "Mark as Done",
      "docbar.bottomLabel": "Done?",
      "docbar.topLabel": "This problem: ",
      "docbar.practice": "Practice this problem",
      "docbar.note": "Note",
      "docbar.listLabel": "List: ",
      "docbar.prev": "‹ Prev",
      "docbar.next": "Next ›",
      "docbar.hint": "Marking highlights it in the graph and updates dashboard progress",

      // Doc AI panel
      "docai.emptyHint": "Questions about this page? Ask the coach. e.g. this part is unclear / what's the complexity / is there a better solution.",
      "docai.roleUser": "Me",
      "docai.roleCoach": "Coach",
      "docai.ctxPage": "[Page you're reading]",
      "docai.ctxTitle": "Title: ",
      "docai.ctxSummary": "Summary: ",
      "docai.ctxQuestion": "My question: ",
      "docai.thinking": "Thinking…",
      "docai.emptyReply": "(AI returned no content, please try again)",
      "docai.errorPrefix": "Error: ",
      "docai.send": "Send",
      "docai.panelTitle": "AI Coach",
      "docai.collapse": "Collapse",
      "docai.tabChat": "Chat",
      "docai.tabConfig": "Settings",
      "docai.quickOutline": "Outline",
      "docai.quickOutlineQ": "What's the core idea of this page? Walk me through it with a framework mindset.",
      "docai.quickComplexity": "Complexity",
      "docai.quickComplexityQ": "What are the time and space complexity of this solution? Why?",
      "docai.quickBetter": "Better?",
      "docai.quickBetterQ": "Is there a better solution? Compare with the current one.",
      "docai.inputPlaceholder": "Ask about this page… (Enter to send)",
      "docai.fabTitle": "Ask AI Coach",

      // AI coach config (ai-coach.js)
      "ai.provider": "Provider",
      "ai.endpoint": "Endpoint",
      "ai.endpointHint": "OpenAI-compatible, with/without /v1",
      "ai.model": "Model",
      "ai.modelHint": "e.g. deepseek-chat / gpt-4o-mini / qwen2.5:7b",
      "ai.apiKey": "API key",
      "ai.testConn": "Test connection",
      "ai.save": "Save",
      "ai.securityHint": "The key is stored only in your browser. Your browser talks to the AI service directly — no third-party server.",
      "ai.saveValidateModel": "Please fill in the model name",
      "ai.saveValidateKey": "Non-local services require an API key",
      "ai.saveSuccess": "Saved",
      "ai.testValidateModel": "Please fill in the model name first",
      "ai.testing": "Testing…",
      "ai.connecting": "Connecting…",
      "ai.err401": "Invalid or unauthorized key (401)",
      "ai.err404": "Wrong endpoint path or model name (404). Check whether /v1 is needed and the model name is correct",
      "ai.errRateLimitPre": "Insufficient balance or rate-limited (",
      "ai.errRateLimitPost": ")",
      "ai.connSuccess": "Connected. Model echo: ",
      "ai.errNetwork": "Network unreachable. For local models, confirm Ollama is running and the address is correct; for online services, check CORS.",
      "ai.errPrefix": "Error: ",
      "ai.notConfigured": "AI service not configured",
      "ai.chatErr401": "Invalid or unauthorized key (401), please check config",
      "ai.chatErr404": "Wrong endpoint or model name (404), please check address and model",
      "ai.chatErrRateLimitPre": "Insufficient balance or rate-limited (",
      "ai.chatErrGenericPre": "AI service returned an error (",
      "ai.emptyReply": "(AI returned no content, please try again)",

      // AI provider presets
      "ai.presetDeepSeek": "DeepSeek (official, direct in CN, cheap)",
      "ai.presetDeepSeekHint": "sk-... (get from platform.deepseek.com)",
      "ai.presetOpenAI": "OpenAI (official)",
      "ai.presetOpenAIHint": "sk-... (requires overseas network)",
      "ai.presetOllama": "Local Ollama (no key needed)",
      "ai.presetOllamaHint": "Leave empty for local model",
      "ai.presetCustom": "Custom / relay (any OpenAI-compatible)",
      "ai.presetCustomHint": "Fill per your provider",

      // Home progress card
      "home.emptyTitle": "Start your first problem",
      "home.emptyBody": "Your pass rate and weak topics show up here after you solve problems. Start with “Two Sum”, or follow the 14-day plan.",
      "home.emptyStartBtn": "Start with Problem 1",
      "home.emptyDashboardBtn": "Dashboard",
      "home.statPassed": "Passed",
      "home.statPassRate": "Pass rate",
      "home.statAttempted": "Attempted",
      "home.statHard": "Hard solved",
      "home.viewDashboard": "View dashboard →",

      // Knowledge card
      "knowledge.cardTitle": "Related problems",
      "knowledge.cardDesc": "These share the same topic and core pattern — practice them together to reinforce:",

      // Judge worker strings
      "worker.timeout": "Runtime timeout",
      "worker.caseFixed": "Sample test",
      "worker.caseRandom": "Random test #",
      "worker.caseCheck": "Code check",

      // AI coach system prompt (instructions sent to AI, switches with user language)
      "ai.sysPersona": "You are the algorithm coach of “LeetCode BaiTiTong”, tutoring a student through LeetCode Hot 100.",
      "ai.sysCurrentProblem": "[Current problem]",
      "ai.sysFieldId": "ID: ",
      "ai.sysFieldTitle": "Title: ",
      "ai.sysFieldDifficulty": "Difficulty: ",
      "ai.sysFieldTopic": "Topic: ",
      "ai.sysKnowledge": "[Knowledge map]",
      "ai.sysStudentState": "[Student's recent state]",
      "ai.sysPrinciples": "[Teaching principles]",
      "ai.sysPrinciple1": "Guide with framework thinking: first identify the template/pattern (sliding window, two pointers, binary search, DFS/BFS, DP, backtracking, monotonic stack, etc.), then build around it.",
      "ai.sysPrinciple2": "When the student is stuck, give tiered hints: direction first, then the idea framework, then key steps. Do not paste a full runnable answer unless explicitly asked.",
      "ai.sysPrinciple3": "When analyzing errors: compare input, expected output, and the student's actual output; point out exactly which step is wrong, why, and how to fix it; remind them of boundary conditions.",
      "ai.sysPrinciple4": "Be concise and structured. Use Python for code unless the student asks for another language.",
      "ai.sysPrinciple5": "Encourage the student appropriately, without empty talk. Answer in English.",
      "ai.sysPrinciple6": "If a knowledge map is provided, point out where this problem sits (which topic, which problems share its pattern) to help the student connect problems — but don't pile up problem numbers.",
      "ai.sysPrinciple7": "If the student's state is provided and marked “Tough” or “OK”, proactively follow up: a brief empathetic line, then targeted advice (review the topic's template, try an easier same-pattern problem, or break this problem down). If “Smooth”, affirm and push higher (ask about complexity optimization or a better solution).",
      "ai.sysKnowledgePrefix": "Knowledge map: this problem belongs to the “",
      "ai.sysKnowledgeSuffix": "” topic",
      "ai.sysKnowledgeSame": "Same-topic problems (suggest lateral practice):",
      "ai.sysFeelCurrent": "Feel on this problem: ",
      "ai.sysFeelExplain": "(student self-rated difficulty)",
      "ai.sysFeelRecent": "Recent daily feelings: ",
      "ai.sysTrendHard": "Trend: ",
      "ai.sysTrendHardTail": " days marked “Tough” recently — suggest slowing down and reviewing that topic's template",
      "ai.sysTrendGeneral": "Trend: recently leaning Tough/OK — encourage and help review weak topics",

      // Practice quick-action prompts (sent to AI)
      "practice.qaHintWithCodePre": "I'm working on this problem. My current code is:",
      "practice.qaHintWithCodePost": "I'm stuck. Give me a hint (don't give the full answer yet — point the direction and key steps).",
      "practice.qaHintNoCode": "I'm working on this problem and haven't started coding. Give me a hint (don't give the full answer yet — point the direction and key steps).",
      "practice.qaDiagCodePre": "My code is:",
      "practice.qaDiagCodePost": "Please review it for potential issues.",
      "practice.qaDiagNoCode": "Tell me the common pitfalls and edge cases for this problem.",
      "practice.qaDiagJudgePre": "My code produced these results:",
      "practice.qaDiagJudgeMid": "My code is:",
      "practice.qaDiagJudgePost": "Help me analyze what's wrong and how to fix it.",
      "practice.qaExplain": "Walk me through this problem: the core pattern, which template it fits, key ideas, and pitfalls. Give the framework first — I'll try writing it myself.",
      "practice.qaReviewWithCodePre": "My code is:",
      "practice.qaReviewWithCodePost": "Review: time/space complexity, optimizations, code style, and whether a better solution exists.",
      "practice.qaReviewNoCode": "Tell me the optimal solution for this problem and its complexity analysis.",

      // Page translation button (Google Translate URL)
      "pt.translate": "Translate",
      "pt.translateTitle": "Translate the walkthrough into {lang} with Google Translate (opens in a new tab)",
    },
  };

  // 题型中文 -> 英文（与题库 topicEn 一致，供 UI 兜底）
  const TOPIC_EN = {
    "哈希表": "Hash Table",
    "二叉树": "Binary Tree",
    "双指针与滑动窗口": "Two Pointers & Sliding Window",
    "动态规划": "Dynamic Programming",
    "回溯算法": "Backtracking",
    "技巧": "Techniques",
    "链表": "Linked List",
    "二分查找": "Binary Search",
    "栈与堆": "Stack & Heap",
    "数组": "Array",
    "图论": "Graph",
    "矩阵": "Matrix",
    "贪心算法": "Greedy",
  };

  function getLang() {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && SUPPORTED.includes(saved)) return saved;
    // 首次访问按浏览器语言推断
    const nav = (navigator.language || "zh").toLowerCase();
    return nav.startsWith("zh") ? "zh" : "en";
  }

  function t(key, vars) {
    const lang = getLang();
    let s = (DICT[lang] && DICT[lang][key]) || (DICT.zh && DICT.zh[key]) || key;
    if (vars) {
      for (const k in vars) {
        s = s.replace(new RegExp("\\{" + k + "\\}", "g"), vars[k]);
      }
    }
    return s;
  }

  // 题型翻译：传入中文或英文都安全返回当前语言
  function topic(name) {
    const lang = getLang();
    if (lang === "en") return TOPIC_EN[name] || name;
    // 反查中文
    for (const cn in TOPIC_EN) if (TOPIC_EN[cn] === name) return cn;
    return name;
  }

  // 难度翻译
  function difficulty(d) {
    const lang = getLang();
    if (lang === "en") return d; // Easy/Medium/Hard 本就是英文
    return t("difficulty." + d) || d;
  }

  // 题目标题：优先用题库的 titleEn / title
  function problemTitle(p) {
    const lang = getLang();
    if (!p) return "";
    if (lang === "en") return p.titleEn || p.title || "";
    return p.title || p.titleEn || "";
  }

  // 扫描 DOM 批量渲染静态文案
  function applyStatic(root) {
    root = root || document;
    root.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      const txt = t(key);
      if (txt && txt !== key) el.textContent = txt;
    });
    root.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      const key = el.getAttribute("data-i18n-placeholder");
      const txt = t(key);
      if (txt && txt !== key) el.setAttribute("placeholder", txt);
    });
    root.querySelectorAll("[data-i18n-title]").forEach((el) => {
      const key = el.getAttribute("data-i18n-title");
      const txt = t(key);
      if (txt && txt !== key) el.setAttribute("title", txt);
    });
    // 更新 <html lang>
    document.documentElement.lang = getLang() === "en" ? "en" : "zh-CN";
  }

  const listeners = [];
  function onLangChange(fn) {
    listeners.push(fn);
  }
  function setLang(lang) {
    if (!SUPPORTED.includes(lang)) return;
    localStorage.setItem(STORAGE_KEY, lang);
    applyStatic(document);
    listeners.forEach((fn) => {
      try { fn(lang); } catch (e) { console.error(e); }
    });
  }
  function curLang() { return getLang(); }

  window.LCI18n = {
    t,
    topic,
    difficulty,
    problemTitle,
    applyStatic,
    setLang,
    curLang,
    onLangChange,
    SUPPORTED,
  };
})();