import { YoutubeTranscript } from 'youtube-transcript';

const NOEMBED = 'https://noembed.com/embed?url=';

export function getPlatform(url) {
  const u = (url || '').toLowerCase();
  if (u.includes('youtube.com') || u.includes('youtu.be')) return 'youtube';
  if (u.includes('xiaohongshu.com') || u.includes('xhslink.com') || u.includes('redbook')) return 'xiaohongshu';
  if (u.includes('douyin.com') || u.includes('iesdouyin.com')) return 'douyin';
  if (u.includes('xiaoyuzhoufm.com') || u.includes('xiaoyuzhou')) return 'xiaoyuzhou';
  return 'unknown';
}

function extractYouTubeVideoId(url) {
  const u = (url || '').trim();
  const m = u.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : null;
}

async function parseYouTube(url) {
  const videoId = extractYouTubeVideoId(url);
  if (!videoId) throw new Error('无效的 YouTube 链接');

  const metaRes = await fetch(NOEMBED + encodeURIComponent(url));
  if (!metaRes.ok) throw new Error('无法获取视频信息');
  const meta = await metaRes.json();
  const title = meta.title || '';
  const description = meta.author_name ? `作者: ${meta.author_name}` : '';
  const thumbnail = meta.thumbnail_url || '';

  let transcriptText = '';
  let durationSec = 0;
  try {
    const chunks = await YoutubeTranscript.fetchTranscript(url);
    transcriptText = (chunks || []).map((c) => c.text).join(' ');
    const last = chunks && chunks.length ? chunks[chunks.length - 1] : null;
    if (last && typeof last.offset === 'number' && typeof last.duration === 'number') {
      durationSec = Math.round((last.offset + last.duration) / 1000);
    }
  } catch (_) {
    transcriptText = '(该视频无公开字幕，请手动粘贴口播原文)';
  }

  return {
    title,
    description,
    thumbnail,
    transcript: transcriptText,
    duration: durationSec,
    durationFormatted: formatDuration(durationSec),
    likes: null,
    completionRate: null,
    favorites: null,
    comments: null,
    coreElements: [],
    language: 'auto',
    needManual: !transcriptText || transcriptText.includes('无公开字幕'),
  };
}

function formatDuration(sec) {
  if (!sec) return '0:00';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

async function parseOtherPlatform(url, platform) {
  const names = {
    xiaohongshu: '小红书',
    douyin: '抖音',
    xiaoyuzhou: '小宇宙',
    unknown: '未知',
  };
  const name = names[platform] || platform;
  return {
    title: '',
    description: '',
    thumbnail: '',
    transcript: '',
    duration: 0,
    durationFormatted: '0:00',
    likes: null,
    completionRate: null,
    favorites: null,
    comments: null,
    coreElements: [],
    language: 'auto',
    needManual: true,
    manualHint: `暂不支持直接解析${name}，请粘贴标题、正文与口播原文后保存为脚本卡片。`,
  };
}

export async function parseUrl(url, platform) {
  if (platform === 'youtube') {
    return parseYouTube(url);
  }
  return parseOtherPlatform(url, platform);
}
