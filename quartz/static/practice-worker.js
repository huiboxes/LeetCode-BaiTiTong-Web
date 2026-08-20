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

// JS 深度相等比较（避免 JSON 字符串空格差异）
function deepEqual(a, b) {
  if (a === b) return true;
  if (a == null || b == null) return a === b;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    return a.every((x, i) => deepEqual(x, b[i]));
  }
  if (typeof a === "object" && typeof b === "object") {
    const ka = Object.keys(a), kb = Object.keys(b);
    if (ka.length !== kb.length) return false;
    return ka.every((k) => deepEqual(a[k], b[k]));
  }
  return false;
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
    if x is None:
        return []
    if not isinstance(x, TreeNode):
        return x
    from collections import deque
    res = []
    q = deque([x])
    while q:
        n = q.popleft()
        if n is None:
            res.append(None); continue
        res.append(n.val)
        q.append(n.left); q.append(n.right)
    while res and res[-1] is None:
        res.pop()
    return res
`;
  }
  return `def _serialize(x):
    return x`;
}

// 把 args（JS 参数数组）转成 Python 调用参数串，展开为 fn(arg1, arg2, ...) 形式
// 约定：gen() 和 fixedCases.args 都返回「参数列表」[参数1, 参数2, ...]，此处展开为逗号分隔的 Python 字面量
// 链表/树的参数（按 inputType）需用 _make_list/_make_tree 包装
function buildCallArgs(args, inputType) {
  if (inputType === "linkedlist") {
    return args.map((a) => `_make_list(${toPyLiteral(a)})`).join(", ");
  }
  if (inputType === "tree") {
    return args.map((a) => `_make_tree(${toPyLiteral(a)})`).join(", ");
  }
  return args.map(toPyLiteral).join(", ");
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
        let got;
        if (problem.mutatesInput) {
          // 原地修改题：函数返回 None，比修改后的第一个参数
          // 第一个参数用 _arg0 变量传入（引用），调用后序列化 _arg0
          const arg0Py = toPyLiteral(tc.args[0]);
          const restArgs = tc.args.slice(1).map(toPyLiteral).join(", ");
          const callStr = restArgs ? `_arg0, ${restArgs}` : "_arg0";
          got = JSON.parse(pyodide.runPython(
            `import json as _j\n_arg0 = ${arg0Py}\n${fn}(${callStr})\n_j.dumps(_serialize(_arg0))`
          ));
        } else {
          const callArgs = buildCallArgs(tc.args, problem.inputType);
          got = JSON.parse(pyodide.runPython(
            `__import__("json").dumps(_serialize(${fn}(${callArgs})))`
          ));
        }
        // 深度比较（避免 json.dumps 空格差异导致的字符串误判）
        // 有 comparator 时（答案不唯一题）用 comparator 比较，否则精确比较
        let pass;
        if (problem.comparator) {
          const expPy = JSON.stringify(tc.expected);
          const gotPy = JSON.stringify(got);
          pass = pyodide.runPython(
            `import json as _j; _cmp(_j.loads(${JSON.stringify(gotPy)}), _j.loads(${JSON.stringify(expPy)}))`
          );
        } else {
          pass = deepEqual(got, tc.expected);
        }
        results.push({
          label: "示例测试",
          status: pass ? "pass" : "WA",
          input: tc.args,
          expected: tc.expected,
          got,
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
          if (problem.mutatesInput) {
            // 原地修改题：深拷贝输入给参考解，调用后序列化修改后的 _arg0
            const arg0Py = toPyLiteral(args[0]);
            const restArgs = args.slice(1).map(toPyLiteral).join(", ");
            const callStr = restArgs ? `_arg0, ${restArgs}` : "_arg0";
            refOut = pyodide.runPython(
              `import json as _j, copy as _c\n_arg0 = _c.deepcopy(${arg0Py})\n_ref_${fn}(${callStr})\n_j.dumps(_serialize(_arg0))`
            );
          } else {
            const callArgs = buildCallArgs(args, problem.inputType);
            refOut = pyodide.runPython(
              `__import__("json").dumps(_serialize(_ref_${fn}(${callArgs})))`
            );
          }
        } catch (err) {
          continue; // 参考解失败 → 输入非法，跳过
        }

        // 用户代码
        let userOut;
        try {
          if (problem.mutatesInput) {
            const arg0Py = toPyLiteral(args[0]);
            const restArgs = args.slice(1).map(toPyLiteral).join(", ");
            const callStr = restArgs ? `_arg0, ${restArgs}` : "_arg0";
            userOut = pyodide.runPython(
              `import json as _j, copy as _c\n_arg0 = _c.deepcopy(${arg0Py})\n${fn}(${callStr})\n_j.dumps(_serialize(_arg0))`
            );
          } else {
            const callArgs = buildCallArgs(args, problem.inputType);
            userOut = pyodide.runPython(
              `__import__("json").dumps(_serialize(${fn}(${callArgs})))`
            );
          }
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

        // 比对：在 Python 端用 == 深度比较，避免 JSON 字符串空格/bool 大小写差异
        // refOut/userOut 是 JSON 字符串，用 json.loads 还原成 Python 对象再比较
        let pass;
        if (problem.comparator) {
          pass = pyodide.runPython(
            `import json as _j; _cmp(_j.loads(${JSON.stringify(refOut)}), _j.loads(${JSON.stringify(userOut)}))`
          );
        } else {
          pass = pyodide.runPython(
            `import json as _j; _j.loads(${JSON.stringify(refOut)}) == _j.loads(${JSON.stringify(userOut)})`
          );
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