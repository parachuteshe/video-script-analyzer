import express from 'express';
import cors from 'cors';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { parseUrl, getPlatform } from './parser.js';
import { getTrending, THEMES, INDUSTRIES } from './trending.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({ origin: true }));
app.use(express.json());
app.use(express.static(join(__dirname, '..', 'public')));

/** 解析单个或多个 URL，返回脚本数据 */
app.post('/api/parse', async (req, res) => {
  try {
    const { urls } = req.body || {};
    const list = Array.isArray(urls) ? urls : (urls ? [urls] : []);
    const trimmed = list.map((u) => String(u).trim()).filter(Boolean);
    if (trimmed.length === 0) {
      return res.status(400).json({ error: '请至少输入一个有效 URL' });
    }
    const results = [];
    for (const url of trimmed) {
      const platform = getPlatform(url);
      const data = await parseUrl(url, platform);
      results.push({ url, platform, ...data });
    }
    res.json({ ok: true, results });
  } catch (err) {
    console.error('Parse error:', err);
    res.status(500).json({
      error: err.message || '解析失败',
      needManual: err.needManual,
      url: err.url,
      platform: err.platform,
    });
  }
});

/** 爆款筛选选项 */
app.get('/api/trending/filters', (_req, res) => {
  res.json({ ok: true, themes: THEMES, industries: INDUSTRIES });
});

/** 爆款视频列表：按主题、行业、平台筛选，支持搜索 */
app.get('/api/trending', (req, res) => {
  const { platform, theme, industry, q, date } = req.query;
  const list = getTrending({
    platform: platform || undefined,
    theme: theme || undefined,
    industry: industry || undefined,
    search: q || undefined,
    date: date || undefined,
  });
  res.json({ ok: true, list });
});

app.listen(PORT, () => {
  console.log(`视频脚本拆解器运行在 http://localhost:${PORT}`);
});
