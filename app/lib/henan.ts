// 河南队赛程比分（功能 5/6）：TheSportsDB 公开接口，服务端缓存 6 小时。
// 失败回退上次缓存；无缓存时只展示静态说明，绝不编造比分。
export interface HenanMatch {
  event: string; home: string; away: string;
  homeScore: number | null; awayScore: number | null;
  date: string; timeLocal: string; league: string; venue: string; status: string;
}
export interface HenanPlayer {
  id: string; name: string; altName: string; position: string; number: string;
  nationality: string; born: string; height: string; weight: string; thumb: string;
}
export interface HenanData {
  team: string; next: HenanMatch[]; last: HenanMatch[]; players: HenanPlayer[];
  fetchedAt: string; source: "live" | "cache" | "static"; stale: boolean;
}
export const HENAN_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const TEAM_ID = "134637"; // Henan FC
const API_BASE = "https://www.thesportsdb.com/api/v1/json/123";

export const STATIC_HENAN: HenanData = {
  team: "河南足球俱乐部", next: [], last: [], players: [],
  fetchedAt: "", source: "static", stale: true,
};

type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;
const str = (v: unknown) => (typeof v === "string" ? v : "");
const score = (v: unknown) => {
  const n = Number(v);
  return v !== null && v !== "" && Number.isFinite(n) ? n : null;
};

export function normalizeMatches(raw: unknown, key: "events" | "results"): HenanMatch[] {
  const list = (raw as Record<string, unknown> | null)?.[key];
  if (!Array.isArray(list)) return [];
  return list
    .filter((e): e is Record<string, unknown> => !!e && typeof e === "object")
    .map((e) => ({
      event: str(e.strEvent), home: str(e.strHomeTeam), away: str(e.strAwayTeam),
      homeScore: score(e.intHomeScore), awayScore: score(e.intAwayScore),
      date: str(e.dateEventLocal) || str(e.dateEvent),
      timeLocal: str(e.strTimeLocal).slice(0, 5),
      league: str(e.strLeague), venue: str(e.strVenue), status: str(e.strStatus),
    }))
    .filter((m) => m.home && m.away)
    .slice(0, 5);
}

export function normalizePlayers(raw: unknown): HenanPlayer[] {
  const list = (raw as Record<string, unknown> | null)?.player;
  if (!Array.isArray(list)) return [];
  return list
    .filter((e): e is Record<string, unknown> => !!e && typeof e === "object")
    .map((e) => ({
      id: str(e.idPlayer), name: str(e.strPlayer).trim(), altName: str(e.strPlayerAlternate).trim(),
      position: str(e.strPosition), number: str(e.strNumber),
      nationality: str(e.strNationality), born: str(e.dateBorn),
      height: str(e.strHeight), weight: str(e.strWeight), thumb: str(e.strThumb),
    }))
    .filter((x) => x.id && x.name)
    .sort((a, b) => (Number(a.number) || 999) - (Number(b.number) || 999) || a.name.localeCompare(b.name))
    .slice(0, 40);
}

let cache: { data: HenanData; at: number } | null = null;
export function resetHenanCache(): void { cache = null; }

async function fetchJson(fetchFn: FetchFn, url: string): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetchFn(url, { headers: { "User-Agent": "hello-penguin" }, signal: controller.signal });
    if (!res.ok) throw new Error(`thesportsdb ${res.status}`);
    return await res.json();
  } finally { clearTimeout(timer); }
}

export async function getHenanData(opts: { fetchFn?: FetchFn; now?: number } = {}): Promise<HenanData> {
  const fetchFn = opts.fetchFn ?? fetch;
  const now = opts.now ?? Date.now();
  if (cache && now - cache.at < HENAN_CACHE_TTL_MS) return { ...cache.data, source: "cache", stale: false };
  try {
    const [nextRaw, lastRaw, playersRaw] = await Promise.all([
      fetchJson(fetchFn, `${API_BASE}/eventsnext.php?id=${TEAM_ID}`),
      fetchJson(fetchFn, `${API_BASE}/eventslast.php?id=${TEAM_ID}`),
      fetchJson(fetchFn, `${API_BASE}/lookup_all_players.php?id=${TEAM_ID}`).catch(() => null),
    ]);
    const data: HenanData = {
      team: "河南足球俱乐部",
      next: normalizeMatches(nextRaw, "events"),
      last: normalizeMatches(lastRaw, "results"),
      players: normalizePlayers(playersRaw),
      fetchedAt: new Date(now).toISOString(), source: "live", stale: false,
    };
    // 两边都空多半是接口异常（休赛期 next 可空，last 应有数据）
    if (!data.next.length && !data.last.length) throw new Error("henan empty");
    cache = { data, at: now };
    return data;
  } catch {
    if (cache) return { ...cache.data, source: "cache", stale: true };
    return STATIC_HENAN;
  }
}

export function henanSummaryText(data: HenanData): string {
  if (!data.next.length && !data.last.length) {
    return "河南队赛程数据暂时拉不到，我不编造比分哦。比赛日先写完算法题再看球，河南队加油 ⚽";
  }
  const lines = ["河南队动态 ⚽"];
  for (const m of data.last.slice(0, 3)) {
    lines.push(`· ${m.date} ${m.home} ${m.homeScore ?? "-"}:${m.awayScore ?? "-"} ${m.away}（${m.league}）`);
  }
  if (data.next.length) {
    for (const m of data.next.slice(0, 3)) {
      lines.push(`· 下一场 ${m.date} ${m.timeLocal} ${m.home} vs ${m.away}${m.venue ? `（${m.venue}）` : ""}`);
    }
  } else {
    lines.push("· 暂时没有公布的下一场比赛（可能是休赛期）");
  }
  if (data.fetchedAt) lines.push(`数据更新于 ${data.fetchedAt.slice(0, 10)}${data.stale ? "（上次同步）" : ""}，来源 TheSportsDB。`);
  return lines.join("\n");
}

/* ---------- 比赛日提醒 ---------- */
export interface MatchdayReminder { level: "today" | "tomorrow" | "soon" | "none"; days: number | null; match: HenanMatch | null; text: string }
export function matchdayReminder(next: HenanMatch[], today: string): MatchdayReminder {
  const upcoming = next.filter((m) => /^\d{4}-\d{2}-\d{2}$/.test(m.date) && m.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date));
  const match = upcoming[0] ?? null;
  if (!match) return { level: "none", days: null, match: null, text: "暂时没有公布的下一场比赛，有赛程了 Pengu 会提醒你。" };
  const days = Math.round((Date.parse(`${match.date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
  const when = days === 0 ? "就是今天" : days === 1 ? "就在明天" : `还有 ${days} 天`;
  const level = days === 0 ? "today" : days === 1 ? "tomorrow" : days <= 3 ? "soon" : "none";
  return { level, days, match, text: `河南队比赛${when} ⚽ ${match.date} ${match.timeLocal} ${match.home} vs ${match.away}${match.venue ? `（${match.venue}）` : ""}。先完成学习打卡，再安心看球！` };
}
