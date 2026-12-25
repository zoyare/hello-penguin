import "./globals.css";

export const metadata = {
  title: "Hello, Penguin · zoyare",
  description: "zoyare 的个人网站：Python + AI 应用开发学习记录、项目与一只宠物小企鹅。",
};

export default function RootLayout({ children }) {
  return (
    <html lang="zh-CN">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Baloo+2:wght@600;700;800&family=Noto+Sans+SC:wght@400;500;700;900&family=ZCOOL+KuaiLe&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
