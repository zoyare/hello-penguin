import { penguinMain } from "./components/penguin-main";

// 企鹅 404：走错冰面了，带回首页。
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-2xl flex-col items-center justify-center px-4 py-20 text-center">
      <img src={penguinMain.src} alt="小企鹅 Pengu" className="h-44 w-44 object-contain" />
      <p className="mt-4 font-round text-6xl font-extrabold text-[var(--navy)]">404</p>
      <h1 className="mt-2 font-display text-[28px]">嘎？这块冰面不存在</h1>
      <p className="mt-2 max-w-md font-bold leading-relaxed text-[var(--dim)]">
        Pengu 在这里找了一圈，什么都没有。你要找的页面可能搬家了，或者地址打错了一个字母。
      </p>
      <a href="/" className="btn-red mt-6 !px-6 !py-3">
        回到首页
      </a>
    </main>
  );
}
