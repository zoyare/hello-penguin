// 节日彩蛋：固定日期每年生效；农历节日只写已核对的 2026/2027 日期，不猜。
export interface Festival { id: string; name: string; emoji: string; line: string; decor: string[] }

const FIXED: Record<string, Festival> = {
  "01-01": { id: "new-year", name: "元旦", emoji: "🎆", line: "新年快乐！新的一年，空白重写、稳稳进步 🎆", decor: ["🎆", "✨", "🎉"] },
  "02-14": { id: "valentine", name: "情人节", emoji: "💝", line: "情人节快乐！Pengu 把爱心分你一半 💝", decor: ["💝", "💗", "🌹"] },
  "03-08": { id: "womens-day", name: "妇女节", emoji: "🌷", line: "妇女节快乐，愿每位女性都被温柔以待 🌷", decor: ["🌷", "💐", "✨"] },
  "05-01": { id: "labour-day", name: "劳动节", emoji: "🛠️", line: "劳动节快乐！休息好，再继续敲代码 🛠️", decor: ["🌻", "✨", "🐧"] },
  "06-01": { id: "childrens-day", name: "儿童节", emoji: "🧸", line: "儿童节快乐！今天 Pengu 也是小朋友 🧸", decor: ["🧸", "🎈", "🍭"] },
  "09-10": { id: "teachers-day", name: "教师节", emoji: "📚", line: "教师节快乐，谢谢每一位带路的老师 📚", decor: ["📚", "🌻", "✨"] },
  "10-01": { id: "national-day", name: "国庆节", emoji: "🇨🇳", line: "国庆快乐！河南队加油，中国加油 🇨🇳", decor: ["🇨🇳", "🎉", "✨"] },
  "10-31": { id: "halloween", name: "万圣节", emoji: "🎃", line: "不给小鱼干就捣蛋！🎃", decor: ["🎃", "👻", "🦇"] },
  "12-24": { id: "christmas-eve", name: "平安夜", emoji: "🍎", line: "平安夜快乐！明天就是 Pengu 的生日啦 🍎", decor: ["🍎", "🎄", "✨"] },
  "12-25": { id: "pengu-birthday", name: "Pengu 生日 · 圣诞节", emoji: "🎂", line: "今天是 Pengu 的生日！2026 年 12 月 25 日 20:00 出生的小企鹅，圣诞快乐 🎂", decor: ["🎂", "🎄", "🎁", "✨"] },
  "12-31": { id: "new-years-eve", name: "跨年夜", emoji: "🥂", line: "跨年夜快乐！今年的打卡，明年的底气 🥂", decor: ["🥂", "🎆", "✨"] },
};

// 已核对农历日期（2027：春节 2/6、元宵 2/20、端午 6/9、中秋 9/15）
const LUNAR: Record<string, Festival> = {
  "2026-02-17": { id: "spring-festival", name: "春节", emoji: "🧧", line: "新春快乐！红包拿来，代码写来 🧧", decor: ["🧧", "🏮", "🎆"] },
  "2026-03-03": { id: "lantern", name: "元宵节", emoji: "🏮", line: "元宵节快乐！汤圆要吃，算法也要刷 🏮", decor: ["🏮", "✨", "🌕"] },
  "2026-06-19": { id: "dragon-boat", name: "端午节", emoji: "🐲", line: "端午安康！粽子配热汤面，绝配 🐲", decor: ["🐲", "🍃", "✨"] },
  "2026-09-25": { id: "mid-autumn", name: "中秋节", emoji: "🌕", line: "中秋快乐！月亮圆圆，Pengu 也圆圆 🌕", decor: ["🌕", "🥮", "✨"] },
  "2027-02-05": { id: "new-years-eve-lunar", name: "除夕", emoji: "🧨", line: "除夕快乐！年夜饭吃饱，明年继续打卡 🧨", decor: ["🧨", "🏮", "🧧"] },
  "2027-02-06": { id: "spring-festival", name: "春节", emoji: "🧧", line: "新春快乐！红包拿来，代码写来 🧧", decor: ["🧧", "🏮", "🎆"] },
  "2027-02-20": { id: "lantern", name: "元宵节", emoji: "🏮", line: "元宵节快乐！汤圆要吃，算法也要刷 🏮", decor: ["🏮", "✨", "🌕"] },
  "2027-06-09": { id: "dragon-boat", name: "端午节", emoji: "🐲", line: "端午安康！粽子配热汤面，绝配 🐲", decor: ["🐲", "🍃", "✨"] },
  "2027-09-15": { id: "mid-autumn", name: "中秋节", emoji: "🌕", line: "中秋快乐！月亮圆圆，Pengu 也圆圆 🌕", decor: ["🌕", "🥮", "✨"] },
};

export function festivalForDate(date: string): Festival | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  return LUNAR[date] ?? FIXED[date.slice(5)] ?? null;
}
