"use client";
// 成就徽章墙：已解锁彩色+解锁日期，未解锁灰色+条件进度。访客可看。
import type { BadgeView } from "../lib/badges";

export function BadgeWall({ badges, compact = false }: { badges: BadgeView[]; compact?: boolean }) {
  const unlocked = badges.filter((b) => b.unlocked).length;
  return (
    <div>
      <p className="text-sm font-bold text-[var(--dim)]">
        已解锁 <b className="font-round text-[var(--red)]">{unlocked}</b> / {badges.length} 枚
        {unlocked === badges.length && badges.length > 0 ? " · 全部集齐，Pengu 封神啦 🎉" : " · 打卡、写日志、专注、自测都能解锁"}
      </p>
      <div className={`mt-3 grid gap-2.5 ${compact ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4"}`}>
        {badges.map((b) => (
          <div
            key={b.id}
            data-search-anchor={`badge-${b.id}`}
            className={`fx-clay rounded-2xl border-[1.5px] px-3 py-3 text-center ${
              b.unlocked
                ? "border-[var(--amber)] bg-[var(--amber-soft)]"
                : "border-[var(--border)] bg-[var(--surface2)] opacity-70"
            }`}
            aria-label={`${b.name}：${b.desc}，${b.unlocked ? `已解锁${b.unlockedAt ? `，${b.unlockedAt}` : ""}` : `进度 ${b.progress}/${b.goal}`}`}
          >
            <div className={`text-[30px] leading-none ${b.unlocked ? "" : "grayscale"}`} aria-hidden>
              {b.unlocked ? b.emoji : "🔒"}
            </div>
            <div className="mt-1.5 font-display text-[15px] leading-tight">{b.name}</div>
            <div className="mt-0.5 text-[12px] font-bold leading-snug text-[var(--dim)]">{b.desc}</div>
            {b.unlocked ? (
              <div className="mt-1.5 text-[12px] font-extrabold text-[var(--red)]">
                ✓ 已解锁{b.unlockedAt ? ` · ${b.unlockedAt}` : ""}
              </div>
            ) : (
              <div className="mt-2">
                <div className="h-2 overflow-hidden rounded-full bg-[var(--surface)]">
                  <div
                    className="h-full rounded-full bg-[var(--ice)] transition-all"
                    style={{ width: `${Math.min(100, (b.progress / b.goal) * 100)}%` }}
                  />
                </div>
                <div className="mt-1 font-round text-[12px] font-bold text-[var(--dim)]">
                  {b.progress} / {b.goal}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
