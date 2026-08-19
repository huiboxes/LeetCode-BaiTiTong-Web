// Pyodide 对拍判题 Worker
// 职责：加载 Pyodide → 注入参考解 + 用户代码 + 生成器 + 比较器 → 跑固定用例 + 对拍 → 回传结果
importScripts("https://cdn.jsdelivr.net/pyodide/v0.26.2/full/pyodide.js");

let pyodideReady = null;

async function getPyodide() {
  if (!pyodideReady) {
    pyodideReady = loadPyodide({
      indexURL: "https://cdn.jsdelivr.net/pyodide/v0.26.2/full/",
    });
  }
  return await pyodideReady;
}

// JS 值 → Python 字面量字符串
function toPyLiteral(val) {
  if (val === null || val === undefined) return "None";
  if (typeof val === "number") return String(val);
  if (typeof val === "boolean") return val ? "True" : "False";
  if (typeof val === "string") return JSON.stringify(val);
  if (Array.isArray(val)) return "[" + val.map(toPyLiteral).join(", ") + "]";
  if (typeof val === "object") {
    const items = Object.entries(val).map(
      ([k, v]) => JSON.stringify(k) + ": " + toPyLiteral(v)
    );
    return "{" + items.join(", ") + "}";
  }
  return "None";
}

// 根据 inputType 给出 ListNode/TreeNode 构建与序列化 helper
function buildHarnessCode(inputType) {
  if (inputType === "linkedlist") {
    return `
class ListNode:
    def __init__(self, val=0, next=None):
        self.val = val
        self.next = next

def _make_list(vals):
    if not vals:
        return None
    head = ListNode(vals[0])
    cur = head
    for v in vals[1:]:
        cur.next = ListNode(v)
        cur = cur.next
    return head

def _list_to_vals(head):
    vals = []
    while head:
        vals.append(head.val)
        head = head.next
    return vals

def _serialize(x):
    if isinstance(x, ListNode):
        return _list_to_vals(x)
    if x is None:
        return []
    return x
`;
  }
  if (inputType === "tree") {
    return `
class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right

def _make_tree(vals):
    if not vals:
        return None
    root = TreeNode(vals[0])
    queue = [root]
    i = 1
    while i < len(vals):
        node = queue.pop(0)
        if i < len(vals) and vals[i] is not None:
            node.left = TreeNode(vals[i])
            queue.append(node.left)
        i += 1
        if i < len(vals) and vals[i] is not None:
            node.right = TreeNode(vals[i])
            queue.append(node.right)
        i += 1
    return root

def _serialize(x):
    return x
`;
  }
  return `def _serialize(x):
    return x`;
}

// 把 args（JS 数组）转成 Python 调用参数串，链表/树第一个参数需包装
function buildCallArgs(args, inputType) {
  if (inputType === "linkedlist" || inputType === "tree") {
    return `[_make_${inputType === "linkedlist" ? "list" : "tree"}(${toPyLiteral(args[0])})]`;
  }
  return "[" + args.map(toPyLiteral).join(", ") + "]";
}

self.onmessage = async (e) => {
  const { type, problem, userCode, roundLimit } = e.data;
  if (type !== "judge") return;
  const fn = problem.functionName;

  try {
    self.postMessage({ type: "progress", stage: "loading" });
    const pyodide = await getPyodide();

    // 1. 注入参考解环境（helper + 参考解 + 序列化 + 可选比较器）
    pyodide.runPython(
      [
        buildHarnessCode(problem.inputType),
        problem.reference,
        problem.comparator
          ? problem.comparator.replace(/^def cmp\b/, "def _cmp")
          : "",
      ].join("\n\n")
    );
    // 保存参考解引用，防止被用户代码覆盖
    pyodide.runPython(`_ref_${fn} = ${fn}`);

    // 2. 注入用户代码（可能含 class 重复定义，会覆盖同名函数——这正是我们要的）
    pyodide.runPython(userCode);

    const results = [];
    let allPass = true;

    // 3. 固定用例（文档示例，sanity check）
    for (const tc of problem.fixedCases) {
      try {
        const callArgs = buildCallArgs(tc.args, problem.inputType);
        const out = pyodide.runPython(
          `__import__("json").dumps(_serialize(${fn}(${callArgs})))`
        );
        const expectedPy = JSON.stringify(tc.expected);
        const pass = out === expectedPy;
        results.push({
          label: "示例测试",
          status: pass ? "pass" : "WA",
          input: tc.args,
          expected: tc.expected,
          got: JSON.parse(out),
        });
        if (!pass) allPass = false;
      } catch (err) {
        results.push({
          label: "示例测试",
          status: "RE",
          error: err.message,
          input: tc.args,
        });
        allPass = false;
      }
    }

    // 4. 对拍：固定用例全过才进入（否则没意义）
    if (allPass) {
      pyodide.runPython(problem.generator);
      for (let i = 0; i < roundLimit; i++) {
        self.postMessage({
          type: "progress",
          stage: "stress",
          current: i + 1,
          total: roundLimit,
        });

        // 生成随机输入
        let args;
        try {
          const argsPy = pyodide.runPython(`__import__("json").dumps(gen())`);
          args = JSON.parse(argsPy);
        } catch (err) {
          continue; // 生成器偶发失败，跳过该轮
        }

        // 参考解
        let refOut;
        try {
          const callArgs = buildCallArgs(args, problem.inputType);
          refOut = pyodide.runPython(
            `__import__("json").dumps(_serialize(_ref_${fn}(${callArgs})))`
          );
        } catch (err) {
          continue; // 参考解失败 → 输入非法，跳过
        }

        // 用户代码
        let userOut;
        try {
          const callArgs = buildCallArgs(args, problem.inputType);
          userOut = pyodide.runPython(
            `__import__("json").dumps(_serialize(${fn}(${callArgs})))`
          );
        } catch (err) {
          results.push({
            label: `随机测试 #${i + 1}`,
            status: "RE",
            error: err.message,
            input: args,
          });
          allPass = false;
          break;
        }

        // 比对
        let pass;
        if (problem.comparator) {
          pass = pyodide.runPython(`_cmp(${refOut}, ${userOut})`);
        } else {
          pass = refOut === userOut;
        }

        if (!pass) {
          results.push({
            label: `随机测试 #${i + 1}`,
            status: "WA",
            input: args,
            expected: JSON.parse(refOut),
            got: JSON.parse(userOut),
          });
          allPass = false;
          break;
        }
      }
    }

    self.postMessage({ type: "done", allPass, results });
  } catch (err) {
    // 语法错误（CE）
    self.postMessage({
      type: "done",
      allPass: false,
      results: [{ label: "代码检查", status: "CE", error: err.message }],
    });
  }
};