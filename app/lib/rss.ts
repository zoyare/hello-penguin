// 学习日志 RSS 2.0 生成（纯函数，可测）。只含公开日志，不含聊天/宠物私密数据。
export interface RssLog { id: number; date: string; title: string; body: string; tags: string }

export function escapeXml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

export function buildRss(logs: RssLog[], siteUrl = "https://hello-penguin.vercel.app"): string {
  const sorted = [...logs].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id));
  const items = sorted.map((l) => {
    const pub = new Date(`${l.date}T12:00:00+08:00`).toUTCString();
    const cats = l.tags.split(/[,，]/).map((t) => t.trim()).filter(Boolean)
      .map((t) => `      <category>${escapeXml(t)}</category>`).join("\n");
    return `    <item>
      <title>${escapeXml(l.title)}</title>
      <link>${siteUrl}/#log-${l.id}</link>
      <guid isPermaLink="false">hello-penguin-log-${l.id}</guid>
      <pubDate>${pub}</pubDate>
      <description>${escapeXml(l.body)}</description>
${cats}
    </item>`;
  }).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Hello, Penguin · zoyare 学习日志</title>
    <link>${siteUrl}/</link>
    <description>Python + AI 应用开发学习记录，每天一篇。</description>
    <language>zh-CN</language>
${items}
  </channel>
</rss>
`;
}
