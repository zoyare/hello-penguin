import "./globals.css";

const SITE = "https://www.hellopengu.bond";
export const metadata = {
  metadataBase: new URL(SITE),
  title: { default: "Hello, Penguin · zoyare", template: "%s · Hello, Penguin" },
  description: "zoyare 的个人网站：软件工程大四，Python + AI 应用开发学习记录、项目与一只宠物小企鹅 Pengu。",
  keywords: ["zoyare", "Python", "AI 应用开发", "FastAPI", "RAG", "Hello Penguin", "个人网站", "学习日志"],
  authors: [{ name: "zoyare", url: "https://github.com/zoyare" }],
  creator: "zoyare",
  alternates: {
    canonical: "/",
    types: { "application/rss+xml": [{ url: "/rss.xml", title: "Hello, Penguin 学习日志" }] },
  },
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [{ url: "/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    type: "website", locale: "zh_CN", url: SITE, siteName: "Hello, Penguin",
    title: "Hello, Penguin · zoyare",
    description: "Python + AI 应用开发学习记录、项目与一只宠物小企鹅 Pengu。",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "Hello, Penguin 小企鹅" }],
  },
  twitter: {
    card: "summary_large_image", title: "Hello, Penguin · zoyare",
    description: "Python + AI 应用开发学习记录、项目与一只宠物小企鹅 Pengu。",
    images: ["/og.png"],
  },
  robots: { index: true, follow: true },
  appleWebApp: { capable: true, title: "Hello, Penguin", statusBarStyle: "default" },
};
export const viewport = {
  width: "device-width", initialScale: 1, viewportFit: "cover",
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#e8f4fc" }, { media: "(prefers-color-scheme: dark)", color: "#10233a" }],
};

export default function RootLayout({ children }) {
  return (
    <html lang="zh-CN">
      <head>
        <meta name="color-scheme" content="light dark" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Baloo+2:wght@600;700;800&family=Noto+Sans+SC:wght@400;500;700;900&family=ZCOOL+KuaiLe&display=swap" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
          "@context": "https://schema.org", "@type": "Person", name: "zoyare", url: SITE,
          email: "zoyaire@gmail.com", sameAs: ["https://github.com/zoyare"],
          knowsAbout: ["Python", "AI 应用开发", "FastAPI", "RAG"],
        }) }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
