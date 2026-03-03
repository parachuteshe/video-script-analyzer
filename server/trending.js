/** 爆款视频模拟数据，可按日期、平台、主题、行业筛选；实际可替换为真实 API */
const THEMES = ['知识', '生活', '科技', '美妆', '美食', '旅行', '财经', '教育', '娱乐', '情感'];
const INDUSTRIES = ['数码', '时尚', '健康', '职场', '亲子', '汽车', '房产', '游戏', '音乐', '影视'];

function randomPick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function generateMockTrending(dateStr) {
  const platforms = [
    { id: 'xiaohongshu', name: '小红书' },
    { id: 'douyin', name: '抖音' },
    { id: 'youtube', name: 'YouTube' },
    { id: 'xiaoyuzhou', name: '小宇宙' },
  ];
  const list = [];
  for (let i = 0; i < 24; i++) {
    const platform = randomPick(platforms);
    const theme = randomPick(THEMES);
    const industry = randomPick(INDUSTRIES);
    list.push({
      id: `trend-${dateStr}-${i}`,
      platform: platform.id,
      platformName: platform.name,
      title: `爆款示例标题 #${i + 1} · ${theme}${industry}`,
      description: `今日热门内容摘要，主题：${theme}，行业：${industry}。`,
      theme,
      industry,
      stats: {
        likes: randomInt(1000, 500000),
        comments: randomInt(100, 50000),
        shares: randomInt(50, 20000),
        completionRate: (randomInt(30, 95) / 100).toFixed(2),
      },
      duration: `${randomInt(1, 15)}:${String(randomInt(0, 59)).padStart(2, '0')}`,
      date: dateStr,
      url: '#',
    });
  }
  return list;
}

const cache = new Map();
const TODAY = new Date().toISOString().slice(0, 10);

function getCachedOrGenerate(dateStr) {
  if (!cache.has(dateStr)) {
    cache.set(dateStr, generateMockTrending(dateStr));
  }
  return cache.get(dateStr);
}

export function getTrending({ platform, theme, industry, search, date }) {
  const dateStr = date || TODAY;
  let list = getCachedOrGenerate(dateStr);

  if (platform) {
    list = list.filter((x) => x.platform === platform);
  }
  if (theme) {
    list = list.filter((x) => x.theme === theme);
  }
  if (industry) {
    list = list.filter((x) => x.industry === industry);
  }
  if (search && search.trim()) {
    const q = search.trim().toLowerCase();
    list = list.filter(
      (x) =>
        x.title.toLowerCase().includes(q) ||
        x.description.toLowerCase().includes(q) ||
        x.theme.toLowerCase().includes(q) ||
        x.industry.toLowerCase().includes(q)
    );
  }

  return list;
}

export { THEMES, INDUSTRIES };
