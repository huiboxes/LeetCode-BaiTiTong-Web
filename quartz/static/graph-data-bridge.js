// 力扣百题通 · 图谱数据桥接
// 背景：Quartz 核心用 `const fetchData = fetch(...)` 注入 contentIndex，const 不挂 window。
//      @quartz-community/graph 插件在另一脚本块 `await fetchData`，跨作用域拿不到 → ReferenceError → 图谱空白。
// 解法：把 fetchData 显式挂到 window，让图谱插件能取到。
//      afterDOMReady 时 const fetchData 已声明（它在 head），此处只做桥接。
(function () {
  try {
    if (typeof window.fetchData === "undefined" && typeof fetchData !== "undefined") {
      window.fetchData = fetchData;
    }
  } catch (e) {
    // fetchData 未定义则静默（图谱会降级为空）
  }
})();