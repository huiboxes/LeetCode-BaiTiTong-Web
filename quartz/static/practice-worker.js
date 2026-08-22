// Pyodide 对拍判题 Worker
// 职责：加载 Pyodide → 注入参考解 + 用户代码 + 生成器 + 比较器 → 跑固定用例 + 对拍 → 回传结果
importScripts("/static/vendor/pyodide@0.26.2/pyodide.js");

let pyodideReady = null;

async function getPyodide() {
  if (!pyodideReady) {
    pyodideReady = loadPyodide({
      indexURL: "/static/vendor/pyodide@0.26.2/",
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

// 设计题 harness：跑操作序列 [ops] + [args]，返回每步序列化结果
// 约定：ops[0] 是构造函数名（== 类名），后续是方法名；args[i] 是该步的参数列表
// 返回值 None 表示构造/void，其余用 json.dumps 序列化（bool/int/str/list 等）
function buildDesignHarness() {
  return `
import json as _json
def _run_ops(cls, ops, args):
    res = []
    obj = None
    name = cls.__name__
    for i, op in enumerate(ops):
        a = args[i] if i < len(args) else []
        if i == 0:
            obj = cls(*a)
            res.append(None)
            continue
        r = getattr(obj, op)(*a)
        res.append(None if r is None else _json.dumps(_serialize(r)))
    return res
`;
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

// ===== JavaScript 执行器（用户写 JS 时用）=====
// 在 Worker 内用 new Function 跑用户 JS 代码，提供与 Python harness 对齐的 helper：
// makeList/makeTree/serialize/runOps，输出格式与 Python _serialize 一致（JSON 可序列化的数组/标量）
// 参考解仍用 Python（Pyodide），两边吃同一份 JSON 输入，各跑各的，比 JSON 输出。

// JS 端 harness 源码（作为字符串注入到用户代码前）
function buildJsHarness(inputType) {
  const shared = `
// 链表节点
function ListNode(val, next) { this.val = (val===undefined?0:val); this.next = (next===undefined?null:next); }
// 树节点
function TreeNode(val, left, right) { this.val = (val===undefined?0:val); this.left = (left===undefined?null:left); this.right = (right===undefined?null:right); }
`;
  let helpers = "";
  if (inputType === "linkedlist") {
    helpers = `
function makeList(vals) {
  if (!vals || vals.length === 0) return null;
  const head = new ListNode(vals[0]);
  let cur = head;
  for (let i = 1; i < vals.length; i++) { cur.next = new ListNode(vals[i]); cur = cur.next; }
  return head;
}
function serialize(x) {
  if (x === null || x === undefined) return [];
  if (x instanceof ListNode) {
    const vals = [];
    while (x) { vals.push(x.val); x = x.next; }
    return vals;
  }
  return x;
}
`;
  } else if (inputType === "tree") {
    helpers = `
function makeTree(vals) {
  if (!vals || vals.length === 0) return null;
  const root = new TreeNode(vals[0]);
  const queue = [root];
  let i = 1;
  while (i < vals.length) {
    const node = queue.shift();
    if (i < vals.length && vals[i] !== null && vals[i] !== undefined) { node.left = new TreeNode(vals[i]); queue.push(node.left); }
    i++;
    if (i < vals.length && vals[i] !== null && vals[i] !== undefined) { node.right = new TreeNode(vals[i]); queue.push(node.right); }
    i++;
  }
  return root;
}
function serialize(x) {
  if (x === null || x === undefined) return [];
  if (!(x instanceof TreeNode)) return x;
  const res = [];
  const q = [x];
  while (q.length) {
    const n = q.shift();
    if (n === null) { res.push(null); continue; }
    res.push(n.val);
    q.push(n.left); q.push(n.right);
  }
  while (res.length && res[res.length - 1] === null) res.pop();
  return res;
}
`;
  } else if (inputType === "design") {
    helpers = `
function runOps(Cls, ops, args) {
  const res = [];
  let obj = null;
  for (let i = 0; i < ops.length; i++) {
    const a = args[i] || [];
    if (i === 0) { obj = new Cls(...a); res.push(null); continue; }
    const r = obj[ops[i]](...a);
    res.push(r === undefined ? null : serialize(r));
  }
  return res;
}
function serialize(x) { return x; }
`;
  } else {
    helpers = `
function serialize(x) { return x; }
`;
  }
  return shared + "\n" + helpers;
}

// 在 Worker 里跑用户 JS 代码并返回结果（JSON 可序列化）
// userCode: 用户写的 JS（含 function 定义或 class 定义）
// callCode: 调用片段，如 "serialize(twoSum([2,7,11,15], 9))" —— 由调用方拼接
// timeoutMs: 超时毫秒，超时抛错
function runJs(userCode, harnessCode, callCode, timeoutMs) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("WORKER_TIMEOUT")), timeoutMs || 8000);
    try {
      // 用 new Function 隔离作用域：harness + 用户代码 + return 调用结果
      // 用户代码里定义的 function/class 在 new Function 作用域内可见
      const fn = new Function(harnessCode + "\n" + userCode + "\nreturn (" + callCode + ");");
      const result = fn();
      clearTimeout(timer);
      resolve(result);
    } catch (e) {
      clearTimeout(timer);
      reject(e);
    }
  });
}

// 构造 JS 端调用片段：把 args（JSON 参数）按 inputType 包装后调用用户函数
// 例如 array: twoSum([2,7,11,15], 9) ；linkedlist: serialize(mergeKLists(makeList([1,4,5]), ...))
function buildJsCall(fn, args, inputType) {
  if (inputType === "linkedlist") {
    const callArgs = args.map((a) => `makeList(${JSON.stringify(a)})`).join(", ");
    return `serialize(${fn}(${callArgs}))`;
  }
  if (inputType === "tree") {
    const callArgs = args.map((a) => `makeTree(${JSON.stringify(a)})`).join(", ");
    return `serialize(${fn}(${callArgs}))`;
  }
  const callArgs = args.map((a) => JSON.stringify(a)).join(", ");
  return `serialize(${fn}(${callArgs}))`;
}

// JS 端原地修改题：返回第一个参数修改后的序列化结果
function buildJsMutateCall(fn, args, inputType) {
  const rest = args.slice(1).map((a) => JSON.stringify(a)).join(", ");
  const callArgs = rest ? `_arg0, ${rest}` : "_arg0";
  const arg0Init = inputType === "linkedlist" ? `makeList(${JSON.stringify(args[0])})`
    : inputType === "tree" ? `makeTree(${JSON.stringify(args[0])})`
    : JSON.stringify(args[0]);
  return `(() => { let _arg0 = ${arg0Init}; ${fn}(${callArgs}); return serialize(_arg0); })()`;
}

// JS 端设计题调用：runOps(类名, ops, args)
function buildJsDesignCall(fn, ops, opArgs) {
  return `runOps(${fn}, ${JSON.stringify(ops)}, ${JSON.stringify(opArgs)})`;
}

self.onmessage = async (e) => {
  const { type, problem, userCode, roundLimit, lang } = e.data;
  if (type !== "judge") return;
  const fn = problem.functionName;
  const isJs = lang === "javascript";

  try {
    self.postMessage({ type: "progress", stage: "loading" });
    const pyodide = await getPyodide();

    // 1. 注入参考解环境（helper + 参考解 + 序列化 + 可选比较器）
    pyodide.runPython(
      [
        buildHarnessCode(problem.inputType),
        problem.inputType === "design" ? buildDesignHarness() : "",
        problem.reference,
        problem.comparator
          ? problem.comparator.replace(/^def cmp\b/, "def _cmp")
          : "",
      ].join("\n\n")
    );
    // 保存参考解引用，防止被用户代码覆盖
    // 函数题：_ref_<fn> = <fn>；设计题：<fn> 是类名，同样保存类引用
    pyodide.runPython(`_ref_${fn} = ${fn}`);

    // 2. 注入用户代码
    // Python 模式：用户代码注入 Pyodide（class 重复定义会覆盖同名函数——这正是我们要的）
    // JS 模式：用户代码不进 Pyodide，稍后用 runJs 在 JS 端跑；这里只准备 JS harness
    let jsHarness = "";
    if (isJs) {
      jsHarness = buildJsHarness(problem.inputType);
    } else {
      pyodide.runPython(userCode);
    }

    const results = [];
    let allPass = true;

    // 3. 固定用例（文档示例，sanity check）
    for (const tc of problem.fixedCases) {
      try {
        let got;
        if (isJs) {
          // JS 模式：用 runJs 跑用户码，expected 直接用 tc.expected
          let callCode;
          if (problem.inputType === "design") {
            callCode = buildJsDesignCall(fn, tc.ops, tc.args);
          } else if (problem.mutatesInput) {
            callCode = buildJsMutateCall(fn, tc.args, problem.inputType);
          } else {
            callCode = buildJsCall(fn, tc.args, problem.inputType);
          }
          got = await runJs(userCode, jsHarness, callCode, problem.timeoutMs);
        } else if (problem.inputType === "design") {
          // 设计题：操作序列 [ops]+[args]，跑 _run_ops 得到每步序列化结果列表
          // None 步（构造/void）在 expected 里对应 null
          const opsPy = JSON.stringify(tc.ops);
          const argsPy = JSON.stringify(tc.args);
          const raw = pyodide.runPython(
            `import json as _j\n_out = _run_ops(${fn}, _j.loads(${JSON.stringify(opsPy)}), _j.loads(${JSON.stringify(argsPy)}))\n_j.dumps([None if x is None else _j.loads(x) for x in _out])`
          );
          got = JSON.parse(raw);
        } else if (problem.mutatesInput) {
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
          label: "fixed",
          status: pass ? "pass" : "WA",
          input: problem.inputType === "design" ? { ops: tc.ops, args: tc.args } : tc.args,
          expected: tc.expected,
          got,
        });
        if (!pass) allPass = false;
      } catch (err) {
        results.push({
          label: "fixed",
          status: "RE",
          error: err.message,
          input: problem.inputType === "design" ? { ops: tc.ops, args: tc.args } : tc.args,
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

        // 设计题：args = [ops, args]；标准题：args = [参数1, 参数2, ...]
        const isDesign = problem.inputType === "design";

        // 参考解
        let refOut;
        try {
          if (isDesign) {
            const [ops, opArgs] = args;
            refOut = pyodide.runPython(
              `import json as _j\n_out = _run_ops(_ref_${fn}, _j.loads(${JSON.stringify(JSON.stringify(ops))}), _j.loads(${JSON.stringify(JSON.stringify(opArgs))}))\n_j.dumps([None if x is None else _j.loads(x) for x in _out])`
            );
          } else if (problem.mutatesInput) {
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
          if (isJs) {
            // JS 模式：用 runJs 跑用户码，返回 JSON 可序列化值
            let callCode;
            if (isDesign) {
              const [ops, opArgs] = args;
              callCode = buildJsDesignCall(fn, ops, opArgs);
            } else if (problem.mutatesInput) {
              callCode = buildJsMutateCall(fn, args, problem.inputType);
            } else {
              callCode = buildJsCall(fn, args, problem.inputType);
            }
            const jsResult = await runJs(userCode, jsHarness, callCode, problem.timeoutMs);
            userOut = JSON.stringify(jsResult);
          } else if (isDesign) {
            const [ops, opArgs] = args;
            userOut = pyodide.runPython(
              `import json as _j\n_out = _run_ops(${fn}, _j.loads(${JSON.stringify(JSON.stringify(ops))}), _j.loads(${JSON.stringify(JSON.stringify(opArgs))}))\n_j.dumps([None if x is None else _j.loads(x) for x in _out])`
            );
          } else if (problem.mutatesInput) {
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
            label: "random:" + (i + 1),
            status: "RE",
            error: err.message,
            input: isDesign ? { ops: args[0], args: args[1] } : args,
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
            label: "random:" + (i + 1),
            status: "WA",
            input: isDesign ? { ops: args[0], args: args[1] } : args,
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
      results: [{ label: "codecheck", status: "CE", error: err.message }],
    });
  }
};