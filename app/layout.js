import "./globals.css";

export const metadata = {
  title: "Hello, Penguin · zoyare",
  description: "zoyare 的个人网站：Python + AI 应用开发学习记录、项目与一只宠物小企鹅。",
};

export default function RootLayout({ children }) {
  return (
    <html lang="zh-CN">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="color-scheme" content="light dark" />
      </head>
      <body>{children}</body>
    </html>
  );
}
