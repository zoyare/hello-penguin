"use client";
// 全站搜索弹窗：顶部入口 / 键盘 / 唤起，手机可用；结果分组直达对应页面与卡片。
import { useEffect, useMemo, useRef, useState } from "react";
import {
  SEARCH_KIND_LABEL, buildSearchIndex, searchItems,
  type ProjectLike, type SearchItem, type SearchKind,
} from "../lib/global-search";
import { PLAN_NOTES } from "./content";
import type { State } from "./api";

const KIND_ICON: Record<SearchKind, string> = {
  log: "📓", project: "🥚", mistake: "🧩", course: "🎓", badge: "🏅",
};
const KIND_ORDER: SearchKind[] = ["log", "project", "mistake", "course", "badge"];

export function GlobalSearch({ state, projects, onClose, onNavigate }: {
  state: State;
  projects: ProjectLike[];
  onClose: () => void;
  onNavigate: (item: SearchItem) => void;
}) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const index = useMemo(() => buildSearchIndex({
    logs: state.logs, planNotes: PLAN_NOTES, mistakes: state.mistakes ?? [],
    courses: state.courses ?? [], badges: state.badges ?? [], projects,
  }), [state, projects]);

  const results = useMemo(() => searchItems(index, query), [index, query]);
  const counts = useMemo(() => {
    const c = new Map<SearchKind, number>();
    for (const i of index) c.set(i.kind, (c.get(i.kind) ?? 0) + 1);
    return c;
  }, [index]);

  useEffect(() => { inputRef.current?.focus(); }, []);
  useEffect(() => { setActive(0); }, [query]);
  useEffect(() => {
    listRef.current?.querySelector(`[data-search-idx="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const pick = (item: SearchItem) => { onClose(); onNavigate(item); };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { e.preventDefault(); onClose(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === "Enter" && results[active]) { e.preventDefault(); pick(results[active]); }
  };

  let flat = -1;
  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center px-3 pt-[8vh] sm:pt-[12vh]"
      role="dialog" aria-modal="true" aria-label="全站搜索">
      <button type="button" aria-label="关闭全站搜索" onClick={onClose} className="absolute inset-0 bg-black/45" />
      <div className="card relative w-full max-w-xl overflow-hidden p-0 shadow-[var(--shadow)]">
        <div className="flex items-center gap-2 border-b border-[var(--border)] px-4 py-3">
          <span aria-hidden className="text-lg">🔍</span>
          <input ref={inputRef} type="search" value={query} onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKey} aria-label="全站搜索"
            placeholder="搜索日志、项目、卡点、课程、徽章…"
            className="min-w-0 flex-1 bg-transparent text-base font-bold outline-none placeholder:text-[var(--dim)]" />
          <button type="button" onClick={onClose} aria-label="关闭"
            className="shrink-0 rounded-full bg-[var(--surface2)] px-3 py-1.5 font-extrabold text-[var(--dim)] active:scale-95">
            ✕
          </button>
        </div>

        <div ref={listRef} className="max-h-[62vh] overflow-y-auto overscroll-contain p-2">
          {!query.trim() && (
            <div className="px-3 py-4">
              <p className="text-sm font-bold text-[var(--dim)]">一处直达全站内容，输入关键词开始搜索：</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {KIND_ORDER.map((k) => (
                  <span key={k} className="chip">{KIND_ICON[k]} {SEARCH_KIND_LABEL[k]} · {counts.get(k) ?? 0}</span>
                ))}
              </div>
              <p className="mt-3 hidden text-[12px] font-bold text-[var(--dim)] sm:block">
                快捷键：按 / 或 Ctrl+K 唤起，↑↓ 选择，Enter 直达，Esc 关闭
              </p>
            </div>
          )}
          {query.trim() && results.length === 0 && (
            <p className="px-3 py-6 text-center font-bold text-[var(--dim)]">
              没找到「{query.trim()}」——换个关键词试试，Pengu 翻遍了日志、项目、卡点、课程和徽章。
            </p>
          )}
          {KIND_ORDER.map((kind) => {
            const group = results.filter((r) => r.kind === kind);
            if (!group.length) return null;
            return (
              <div key={kind} className="mb-1">
                <p className="px-3 pb-1 pt-2 text-[12px] font-extrabold tracking-wide text-[var(--dim)]">
                  {KIND_ICON[kind]} {SEARCH_KIND_LABEL[kind]}
                </p>
                {group.map((item) => {
                  flat += 1;
                  const idx = flat;
                  return (
                    <button key={`${item.kind}-${item.anchor ?? item.projectId ?? item.title}`}
                      type="button" data-search-idx={idx} onClick={() => pick(item)}
                      onMouseEnter={() => setActive(idx)}
                      className={`block w-full rounded-2xl px-3 py-2.5 text-left active:scale-[0.99] ${
                        idx === active ? "bg-[var(--ice-soft)]" : ""}`}>
                      <b className="block leading-snug">{item.title}</b>
                      <small className="font-bold text-[var(--dim)]">{item.sub}</small>
                      {item.body && (
                        <span className="mt-0.5 line-clamp-1 block text-sm text-[var(--dim)]">{item.body}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
