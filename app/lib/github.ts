// GitHub 公开动态同步（功能 3/6）：服务端拉 zoyare 公开仓库与活动，
// 内存缓存 1 小时防限流；失败回退上次缓存，再不行回退静态项目卡，永不白屏。
// 只用公开 API，不需要任何密钥。

export interface GithubRepo {
  name: string;
  description: string;
  language: string;
  stars: number;
  forks: number;
  updatedAt: string; // ISO
  url: string;
  isFork: boolean;
}
export interface GithubEvent {
  type: string;
  repo: string;
  summary: string;
  createdAt: string; // ISO
  url: string;
}
export interface ContributionDay { date: string; count: number; level: number }
export interface GithubContributions { days: ContributionDay[]; total: number; activeDays: number }
export interface GithubActivity {
  user: string;
  repos: GithubRepo[];
  events: GithubEvent[];
  contributions: GithubContributions;
  fetchedAt: string; // ISO，本次数据获取时间
  source: "live" | "cache" | "static";
  stale: boolean; // true = GitHub 暂时拉不到，展示的是旧数据
}

export const GITHUB_USER = "zoyare";
export const GITHUB_CACHE_TTL_MS = 60 * 60 * 1000; // 1 小时

/** 静态兜底：GitHub 拉不到且无缓存时展示的已知公开项目（不编造星标数）。 */
export const STATIC_GITHUB: GithubActivity = {
  user: GITHUB_USER,
  repos: [
    { name: "hello-penguin", description: "Hello, Penguin 个人网站：学习日志、宠物 Pengu 与项目记录", language: "TypeScript", stars: 0, forks: 0, updatedAt: "", url: "https://github.com/zoyare/hello-penguin", isFork: false },
    { name: "dsh-chinese", description: "GitHub 开源项目（含自动化 CI/CD）", language: "", stars: 0, forks: 0, updatedAt: "", url: "https://github.com/zoyare/dsh-chinese", isFork: false },
    { name: "food-locator", description: "食品定位应用（部署在 Vercel）", language: "", stars: 0, forks: 0, updatedAt: "", url: "https://github.com/zoyare/food-locator", isFork: false },
  ],
  events: [],
  contributions: { days: [], total: 0, activeDays: 0 },
  fetchedAt: "",
  source: "static",
  stale: true,
};

type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;

function str(v: unknown): string { return typeof v === "string" ? v : ""; }
function num(v: unknown): number { return typeof v === "number" && Number.isFinite(v) ? v : 0; }

export function normalizeRepos(raw: unknown): GithubRepo[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((r): r is Record<string, unknown> => !!r && typeof r === "object" && !!(r as any).name)
    .map((r) => ({
      name: str(r.name),
      description: str(r.description),
      language: str(r.language),
      stars: num(r.stargazers_count),
      forks: num(r.forks_count),
      updatedAt: str(r.pushed_at) || str(r.updated_at),
      url: str(r.html_url) || `https://github.com/${GITHUB_USER}/${str(r.name)}`,
      isFork: r.fork === true,
    }))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 8);
}

const EVENT_LABELS: Record<string, string> = {
  PushEvent: "推送了新提交",
  CreateEvent: "创建了新内容",
  PullRequestEvent: "更新了 Pull Request",
  IssuesEvent: "更新了 Issue",
  IssueCommentEvent: "评论了 Issue",
  WatchEvent: "给仓库点了星",
  ForkEvent: "Fork 了仓库",
  ReleaseEvent: "发布了新版本",
  PublicEvent: "把仓库设为公开",
};

export function normalizeEvents(raw: unknown): GithubEvent[] {
  if (!Array.isArray(raw)) return [];
  const out: GithubEvent[] = [];
  for (const e of raw) {
    if (!e || typeof e !== "object") continue;
    const ev = e as Record<string, any>;
    const type = str(ev.type);
    const repo = str(ev.repo?.name);
    if (!type || !repo) continue;
    let summary = EVENT_LABELS[type] ?? "有了新动态";
    if (type === "PushEvent") {
      const ref = str(ev.payload?.ref).replace("refs/heads/", "");
      const commits = Array.isArray(ev.payload?.commits) ? ev.payload.commits.length : 0;
      summary = `推送了${commits ? ` ${commits} 个` : "新"}提交${ref ? `到 ${ref} 分支` : ""}`;
    } else if (type === "CreateEvent") {
      const refType = str(ev.payload?.ref_type);
      summary = refType === "branch" ? `创建了分支 ${str(ev.payload?.ref)}`
        : refType === "tag" ? `打了标签 ${str(ev.payload?.ref)}` : "创建了新仓库";
    } else if (type === "PullRequestEvent") {
      summary = `${str(ev.payload?.action) === "closed" ? "合并/关闭" : "更新"}了 Pull Request`;
    }
    out.push({
      type, repo, summary,
      createdAt: str(ev.created_at),
      url: `https://github.com/${repo}`,
    });
    if (out.length >= 8) break;
  }
  return out;
}

/** 解析 GitHub 公开贡献日历 HTML（真实数据；解析不到返回空，不编造）。 */
export function parseContributions(html: string): GithubContributions {
  const counts = new Map<string, number>();
  for (const m of html.matchAll(/<tool-tip[^>]*for="(contribution-day-component-[^"]+)"[^>]*>([^<]*)<\/tool-tip>/g)) {
    const text = m[2].trim();
    const n = /^No contributions/.test(text) ? 0 : Number((text.match(/^([\d,]+) contribution/) ?? [])[1]?.replace(/,/g, ""));
    if (Number.isFinite(n)) counts.set(m[1], n);
  }
  const days: ContributionDay[] = [];
  for (const m of html.matchAll(/data-date="(\d{4}-\d{2}-\d{2})" id="(contribution-day-component-[^"]+)" data-level="(\d)"/g)) {
    days.push({ date: m[1], count: counts.get(m[2]) ?? 0, level: Math.min(4, Number(m[3]) || 0) });
  }
  days.sort((a, b) => a.date.localeCompare(b.date));
  return { days, total: days.reduce((n, d) => n + d.count, 0), activeDays: days.filter((d) => d.count > 0).length };
}

let cache: { data: GithubActivity; at: number } | null = null;
/** 测试用：清空内存缓存。 */
export function resetGithubCache(): void { cache = null; }

async function fetchJson(fetchFn: FetchFn, url: string): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetchFn(url, {
      headers: { Accept: "application/vnd.github+json", "User-Agent": "hello-penguin" },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`github ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchContributions(fetchFn: FetchFn): Promise<GithubContributions> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetchFn(`https://github.com/users/${GITHUB_USER}/contributions`, {
      headers: { "User-Agent": "hello-penguin" }, signal: controller.signal,
    });
    if (!res.ok) throw new Error(`contributions ${res.status}`);
    return parseContributions(await res.text());
  } finally { clearTimeout(timer); }
}

/**
 * 拉取 GitHub 动态：1 小时内直接用缓存；过期才请求公开 API。
 * 请求失败（限流/网络）回退上次缓存并标 stale；从无缓存回退静态项目卡。
 */
export async function getGithubActivity(
  opts: { fetchFn?: FetchFn; now?: number } = {},
): Promise<GithubActivity> {
  const fetchFn = opts.fetchFn ?? fetch;
  const now = opts.now ?? Date.now();
  if (cache && now - cache.at < GITHUB_CACHE_TTL_MS) {
    return { ...cache.data, source: "cache", stale: false };
  }
  try {
    const [reposRaw, eventsRaw, contributions] = await Promise.all([
      fetchJson(fetchFn, `https://api.github.com/users/${GITHUB_USER}/repos?per_page=30&sort=updated&type=owner`),
      fetchJson(fetchFn, `https://api.github.com/users/${GITHUB_USER}/events/public?per_page=20`),
      fetchContributions(fetchFn).catch(() => cache?.data.contributions ?? { days: [], total: 0, activeDays: 0 }),
    ]);
    const repos = normalizeRepos(reposRaw);
    const events = normalizeEvents(eventsRaw);
    if (!repos.length && !events.length) throw new Error("github empty");
    const data: GithubActivity = {
      user: GITHUB_USER, repos, events, contributions,
      fetchedAt: new Date(now).toISOString(), source: "live", stale: false,
    };
    cache = { data, at: now };
    return data;
  } catch {
    if (cache) return { ...cache.data, source: "cache", stale: true };
    return STATIC_GITHUB;
  }
}

/** 给 Pengu 聊天用的动态摘要（基于缓存数据，范围内回答）。 */
export function githubSummaryText(data: GithubActivity): string {
  if (!data.repos.length && !data.events.length) {
    return "GitHub 动态暂时拉不到呢，不过 zoyare 的主页在 github.com/zoyare，项目页也有静态项目卡可以看。";
  }
  const lines: string[] = [];
  if (data.events.length) {
    lines.push("最近的 GitHub 动态 🐧");
    for (const e of data.events.slice(0, 5)) {
      lines.push(`· ${e.createdAt.slice(0, 10)} 在 ${e.repo} ${e.summary}`);
    }
  }
  if (data.repos.length) {
    lines.push(`公开仓库共展示 ${data.repos.length} 个，最近更新的是 ${data.repos[0].name}${data.repos[0].language ? `（${data.repos[0].language}）` : ""}。`);
  }
  if (data.contributions?.days.length) lines.push(`过去一年共 ${data.contributions.total} 次贡献，活跃 ${data.contributions.activeDays} 天，项目页有贡献墙。`);
  if (data.stale) lines.push("（GitHub 暂时连不上，这是上次同步的数据）");
  lines.push("项目页有完整的仓库卡片和动态时间线哦。");
  return lines.join("\n");
}
