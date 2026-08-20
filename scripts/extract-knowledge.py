#!/usr/bin/env python3
# 力扣百题通 · 知识图谱提取
# 从题目详解的「专题归类」行 + 专题总结的反向引用，提取每题在知识体系中的位置，
# 生成 quartz/static/problems/knowledge.json，供 AI 教练答疑时注入知识上下文。
#
# 输出结构：
# {
#   "topics": [ {id, title, file, problems:[题号...]} ],   # 13 个专题及其题目
#   "problems": { "1": {topics:[专题id...], siblings:[同专题题号...], note:"..."} , ...}
# }
import json, re, os
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
DETAIL_DIR = BASE / "content/wiki/题目详解"
TOPIC_DIR = BASE / "content/wiki/专题总结"
OUT = BASE / "quartz/static/problems/knowledge.json"

# 13 个专题的权威清单（文件名 → id/title），与 index.json 的 topic 字段对齐
TOPICS = [
    ("01-哈希表", "哈希表"),
    ("02-双指针与滑动窗口", "双指针与滑动窗口"),
    ("03-数组与矩阵", "数组"),
    ("03-数组与矩阵", "矩阵"),
    ("04-链表", "链表"),
    ("05-二叉树", "二叉树"),
    ("06-栈与堆", "栈与堆"),
    ("07-图论", "图论"),
    ("08-回溯算法", "回溯算法"),
    ("09-二分查找", "二分查找"),
    ("10-动态规划", "动态规划"),
    ("11-贪心算法", "贪心"),
    ("12-技巧专题", "技巧"),
]

# 引用名（去 02-Wiki/专题总结/ 前缀后）→ 专题文件名（归一化所有历史不一致）
REF_MAP = {
    "01-哈希表": "01-哈希表",
    "02-双指针与滑动窗口": "02-双指针与滑动窗口",
    "03-数组": "03-数组与矩阵",
    "03-数组与矩阵": "03-数组与矩阵",
    "04-贪心": "11-贪心算法",        # 历史误编号
    "04-链表": "04-链表",
    "05-二叉树": "05-二叉树",
    "05-单调栈": "06-栈与堆",         # 单调栈归入栈与堆
    "06-动态规划": "10-动态规划",      # 历史误编号
    "06-栈与堆": "06-栈与堆",
    "07-图论": "07-图论",
    "07-栈": "06-栈与堆",
    "07-栈与堆": "06-栈与堆",
    "08-回溯算法": "08-回溯算法",
    "09-二分查找": "09-二分查找",
    "10-动态规划": "10-动态规划",
    "11-贪心": "11-贪心算法",
    "12-技巧专题": "12-技巧专题",
    # 纯短名（无编号）
    "哈希表": "01-哈希表",
    "双指针与滑动窗口": "02-双指针与滑动窗口",
    "数组": "03-数组与矩阵",
    "矩阵": "03-数组与矩阵",
    "链表": "04-链表",
    "二叉树": "05-二叉树",
    "栈与堆": "06-栈与堆",
    "图论": "07-图论",
    "回溯算法": "08-回溯算法",
    "二分查找": "09-二分查找",
    "动态规划": "10-动态规划",
    "贪心": "11-贪心算法",
    "技巧": "12-技巧专题",
    "前缀和": "03-数组与矩阵",        # 前缀和归入数组与矩阵
    "排序": "12-技巧专题",
    "单调栈": "06-栈与堆",
}

# 专题文件名 → 该专题的 index.json topic 名（用于和题目 meta 对齐）
FILE_TO_TOPIC = {
    "01-哈希表": "哈希表",
    "02-双指针与滑动窗口": "双指针与滑动窗口",
    "03-数组与矩阵": "数组",   # 注意：数组/矩阵都映射到这个文件
    "04-链表": "链表",
    "05-二叉树": "二叉树",
    "06-栈与堆": "栈与堆",
    "07-图论": "图论",
    "08-回溯算法": "回溯算法",
    "09-二分查找": "二分查找",
    "10-动态规划": "动态规划",
    "11-贪心算法": "贪心",
    "12-技巧专题": "技巧",
}

def extract_topics_from_detail(text):
    """从题目详解正文提取「专题归类」行里的所有专题引用，归一化为文件名"""
    topics = []
    for line in text.splitlines():
        if "专题归类" not in line:
            continue
        # 提取 [[...]] 里的内容
        for m in re.findall(r"\[\[([^\]]+)\]\]", line):
            ref = m.split("专题总结/")[-1] if "专题总结/" in m else m.split("/")[-1]
            ref = ref.split("|")[0].strip()
            fname = REF_MAP.get(ref)
            if fname and fname not in topics:
                topics.append(fname)
        break  # 只看第一行专题归类
    return topics

def main():
    # 1. 从 index.json 拿题目 meta（id→topic）
    idx = json.load(open(BASE / "quartz/static/problems/index.json", encoding="utf-8"))
    id_to_meta = {p["id"]: p for p in idx["problems"]}

    # 2. 遍历题目详解，提取专题归类
    problem_topics = {}  # id → [专题文件名...]
    for f in sorted(DETAIL_DIR.glob("*.md")):
        m = re.match(r"^(\d+)-", f.name)
        if not m:
            continue
        pid = int(m.group(1))
        text = f.read_text(encoding="utf-8")
        tps = extract_topics_from_detail(text)
        # 若详解里没提到专题，用 index.json 的 topic 兜底
        if not tps and pid in id_to_meta:
            t = id_to_meta[pid]["topic"]
            # 反向找文件
            for fname, tname in FILE_TO_TOPIC.items():
                if tname == t:
                    tps = [fname]
                    break
        problem_topics[pid] = tps

    # 3. 构建反向索引：专题文件名 → [题号...]
    topic_problems = {fname: [] for fname in FILE_TO_TOPIC}
    for pid, tps in problem_topics.items():
        for fname in tps:
            if fname in topic_problems:
                topic_problems[fname].append(pid)

    # 4. 输出
    topics_out = []
    for fname in FILE_TO_TOPIC:
        probs = sorted(topic_problems[fname])
        topics_out.append({
            "id": fname,
            "title": FILE_TO_TOPIC[fname],
            "file": fname,   # 专题总结文件名（不含 .md）
            "problems": probs,
        })

    problems_out = {}
    for pid, tps in problem_topics.items():
        meta = id_to_meta.get(pid, {})
        siblings = []
        for fname in tps:
            for sib in topic_problems.get(fname, []):
                if sib != pid and sib not in siblings:
                    siblings.append(sib)
        problems_out[str(pid)] = {
            "topics": tps,
            "topicNames": [FILE_TO_TOPIC.get(f, f) for f in tps],
            "siblings": sorted(siblings),
            "title": meta.get("title", ""),
            "difficulty": meta.get("difficulty", ""),
        }

    out = {"version": 1, "topics": topics_out, "problems": problems_out}
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")

    # 统计
    with_topic = sum(1 for tps in problem_topics.values() if tps)
    print(f"提取完成：{with_topic}/{len(problem_topics)} 题有专题归类")
    print(f"专题分布：")
    for t in topics_out:
        print(f"  {t['title']:12s} {len(t['problems']):2d} 题")
    print(f"输出：{OUT}")

if __name__ == "__main__":
    main()