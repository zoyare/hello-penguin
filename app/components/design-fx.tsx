"use client";
// 设计词库推荐组合（与云端版同步）：数字递增 / 磁性按钮 / 交错滚动显现。
// 桌面专属效果（磁性）在触屏自动降级；prefers-reduced-motion 时直接显示终值。
import { useEffect, useRef, useState, type ReactNode, type MouseEvent } from "react";

const reduced = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = () =>
  typeof window !== "undefined" && window.matchMedia("(hover: hover) and (pointer: fine)").matches;

/** 数字递增：进入视口后从 0 滚到真实值，终点精确；减少动态时直接终值。 */
export function CountUp({ value, suffix = "" }: { value: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(value); // 初始显示真实值，JS 失效也不误导
  const done = useRef(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || done.current || reduced() || value <= 0) { setShown(value); return; }
    const io = new IntersectionObserver((entries) => {
      if (!entries[0]?.isIntersecting || done.current) return;
      done.current = true;
      io.disconnect();
      const t0 = performance.now(), dur = 900;
      const tick = (t: number) => {
        const p = Math.min(1, (t - t0) / dur);
        const eased = 1 - Math.pow(1 - p, 3);
        setShown(Math.round(value * eased));
        if (p < 1) requestAnimationFrame(tick); else setShown(value);
      };
      requestAnimationFrame(tick);
    }, { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, [value]);
  return <span ref={ref}>{shown}{suffix}</span>;
}

/** 磁性按钮：桌面指针靠近时轻微吸附（封顶 6px），离开弹簧回弹；手机无此效果。 */
export function Magnetic({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  const onMove = (e: MouseEvent) => {
    const el = ref.current;
    if (!el || !finePointer() || reduced()) return;
    const r = el.getBoundingClientRect();
    const dx = Math.max(-6, Math.min(6, (e.clientX - (r.left + r.width / 2)) * 0.18));
    const dy = Math.max(-6, Math.min(6, (e.clientY - (r.top + r.height / 2)) * 0.18));
    el.style.transform = `translate(${dx}px, ${dy}px)`;
  };
  const onLeave = () => { if (ref.current) ref.current.style.transform = ""; };
  return (
    <span ref={ref} className="fx-magnetic" onMouseMove={onMove} onMouseLeave={onLeave}>
      {children}
    </span>
  );
}

/** 交错滚动显现：进入视口时上浮淡入，index 决定交错延迟（封顶 5 档）。
 *  显现前内容保持可见（不藏内容），只做入场动画。 */
export function Reveal({ children, index = 0, className = "" }: {
  children: ReactNode; index?: number; className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced()) { setInView(true); return; }
    const io = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting) { setInView(true); io.disconnect(); }
    }, { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`${className} ${inView ? "fx-reveal-in" : ""}`}
      style={{ animationDelay: `${Math.min(index, 5) * 70}ms` }}>
      {children}
    </div>
  );
}

/** 桌面聚光灯：指针位置驱动的径向高光（CSS 变量），触屏不触发。 */
export function spotlightProps() {
  return {
    onMouseMove: (e: MouseEvent<HTMLElement>) => {
      if (!finePointer()) return;
      const r = e.currentTarget.getBoundingClientRect();
      e.currentTarget.style.setProperty("--spot-x", `${e.clientX - r.left}px`);
      e.currentTarget.style.setProperty("--spot-y", `${e.clientY - r.top}px`);
    },
  };
}
