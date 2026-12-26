// 全站搜索：索引五类内容、多关键词匹配、排序、直达锚点与入口
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { buildSearchIndex, searchItems } from "../app/lib/global-search.ts";

const index = buildSearchIndex({
  logs: [{ id: 1, date: "2026-12-25", title: "小企鹅的诞生", body: "出生啦", tags: "Pengu", checkText: "" }],
  planNotes: [
    { date: "2026-12-25", label: "12月25日", title: "同日计划应被替代", tags: [], body: "", check: "" },
    { date: "2026-12-31", label: "12月31日", title: "FastAPI 入门", tags: ["FastAPI"], body: "路由与校验", check: "写接口" },
  ],
  mistakes: [{ id: 2, title: "二分边界", detail: "left right", solution: "闭区间", tags: "C++", status: "open" }],
  courses: [{ id: 3, title: "黑马 Python", provider: "B站", progress: 10, note: "" }],
  badges: [{ id: "first-checkin", name: "初次打卡", desc: "完成第一次学习打卡", unlocked: true }],
  projects: [{ id: "rag", name: "RAG 知识库问答", status: "计划中", intro: "向量检索", stack: ["Embedding"] }],
});
assert.equal(index.length, 6, "五类索引齐全且同日计划去重");
assert.equal(searchItems(index, "FastAPI")[0].anchor, "plan-2026-12-31", "日志直达锚点");
assert.equal(searchItems(index, "向量")[0].projectId, "rag", "项目正文命中");
assert.equal(searchItems(index, "二分 闭区间").length, 1, "多关键词 AND");
assert.equal(searchItems(index, "二分 不存在词").length, 0, "多关键词任一不中则无结果");
assert.equal(searchItems(index, "打卡")[0].kind, "badge", "徽章标题优先于正文");
assert.equal(searchItems(index, "  ").length, 0, "空查询无结果");
assert.equal(searchItems(index, "python")[0].kind, "course", "英文大小写不敏感");

const app = readFileSync("app/components/App.tsx", "utf8");
const gs = readFileSync("app/components/GlobalSearch.tsx", "utf8");
const dict = readFileSync("app/components/i18n-dict.ts", "utf8");
assert.ok(app.includes("全站搜索") && app.includes('e.key === "/"'), "顶部入口+键盘/唤起");
assert.ok(app.includes("ctrlKey") && app.includes("metaKey"), "Ctrl/Cmd+K 唤起");
assert.ok(gs.includes("ArrowDown") && gs.includes("Enter") && gs.includes("Escape"), "方向键/回车/Esc");
assert.ok(app.includes("data-search-anchor") && app.includes("search-flash"), "直达滚动高亮");
assert.ok(dict.includes("Search the site") && dict.includes("Search logs, projects"), "英文词条");
console.log("global-search tests passed");
