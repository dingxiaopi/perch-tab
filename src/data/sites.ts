import { getLang } from '@/i18n';
import { APP_ICONS } from './appIcons';
/**
 * 网站库：添加图标时的「网站库」页签，同时充当品牌色表。
 * 微光绘图规格见 perchMarks.ts，slug 对应随包的 simple-icons 品牌路径。
 * 有自定义底色、或选择简约图标时走单色标志与文字回退。
 */
export interface LibrarySite {
  name: string;
  url: string;
  color: string;
  slug?: string;
  /** glyph 本身是深色时，用浅底 + 彩色 glyph */
  light?: boolean;
  desc: string;
  cat: SiteCategory;
}

export type SiteCategory =
  'AI' | '社区' | '视频' | '音乐' | '购物' | '开发' | '设计' | '效率' | '资讯' | '生活' | '浏览器';

export const SITE_CATEGORIES: SiteCategory[] = [
  '浏览器',
  'AI',
  '社区',
  '视频',
  '音乐',
  '购物',
  '开发',
  '设计',
  '效率',
  '资讯',
  '生活',
];

export const BROWSER_PAGES: LibrarySite[] = [
  {
    name: '扩展管理',
    url: 'chrome://extensions/',
    color: '#4279df',
    desc: '查看、启用或停用扩展',
    cat: '浏览器',
  },
  {
    name: '书签管理',
    url: 'chrome://bookmarks/',
    color: '#ec901d',
    desc: '查找和整理浏览器书签',
    cat: '浏览器',
  },
  {
    name: '历史记录',
    url: 'chrome://history/',
    color: '#159ab7',
    desc: '查看最近浏览过的网页',
    cat: '浏览器',
  },
  {
    name: '浏览器设置',
    url: 'chrome://settings/',
    color: '#65748d',
    desc: '隐私、外观和默认搜索引擎',
    cat: '浏览器',
  },
];

// 只为四个内置地址调用浏览器的标签页接口。
export function browserPage(url: string) {
  return BROWSER_PAGES.find((p) => p.url === url || p.url.slice(0, -1) === url);
}

export const SITE_LIBRARY: LibrarySite[] = [
  // AI
  {
    name: 'ChatGPT',
    url: 'https://chatgpt.com',
    color: '#0f0f0f',
    slug: 'openai',
    desc: 'OpenAI 对话助手',
    cat: 'AI',
  },
  {
    name: 'Claude',
    url: 'https://claude.ai',
    color: '#d97757',
    slug: 'claude',
    desc: 'Anthropic 的 AI 助手',
    cat: 'AI',
  },
  {
    name: 'Gemini',
    url: 'https://gemini.google.com',
    color: '#1c69ff',
    slug: 'googlegemini',
    desc: 'Google AI 助手',
    cat: 'AI',
  },
  {
    name: 'DeepSeek',
    url: 'https://chat.deepseek.com',
    color: '#4d6bfe',
    desc: '深度求索',
    cat: 'AI',
  },
  { name: 'Kimi', url: 'https://kimi.moonshot.cn', color: '#111111', desc: '月之暗面', cat: 'AI' },
  { name: '豆包', url: 'https://www.doubao.com', color: '#3c6cff', desc: '字节跳动 AI', cat: 'AI' },
  {
    // 保留旧名称作为收藏和图标的键。
    name: '通义',
    url: 'https://www.qianwen.com/chat/',
    color: '#615ced',
    desc: '阿里通义千问',
    cat: 'AI',
  },
  {
    name: 'WorkBuddy',
    url: 'https://www.workbuddy.cn/',
    color: '#10b68e',
    desc: '腾讯 AI 工作台',
    cat: 'AI',
  },
  {
    name: 'Perplexity',
    url: 'https://www.perplexity.ai',
    color: '#1f1f1f',
    slug: 'perplexity',
    desc: 'AI 搜索',
    cat: 'AI',
  },
  {
    name: 'Midjourney',
    url: 'https://www.midjourney.com',
    color: '#0b0b0b',
    desc: 'AI 绘画',
    cat: 'AI',
  },
  {
    name: 'Hugging Face',
    url: 'https://huggingface.co',
    color: '#ffd21e',
    slug: 'huggingface',
    light: true,
    desc: 'AI 模型社区',
    cat: 'AI',
  },

  // 社区
  {
    name: '知乎',
    url: 'https://www.zhihu.com',
    color: '#0084ff',
    slug: 'zhihu',
    desc: '有问题，就会有答案',
    cat: '社区',
  },
  {
    name: '微博',
    url: 'https://weibo.com',
    color: '#e6162d',
    slug: 'sinaweibo',
    desc: '随时随地发现新鲜事',
    cat: '社区',
  },
  {
    name: '小红书',
    url: 'https://www.xiaohongshu.com',
    color: '#ff2442',
    slug: 'xiaohongshu',
    desc: '你的生活指南',
    cat: '社区',
  },
  {
    name: '豆瓣',
    url: 'https://www.douban.com',
    color: '#2d9678',
    slug: 'douban',
    desc: '书影音与小组',
    cat: '社区',
  },
  {
    name: 'V2EX',
    url: 'https://www.v2ex.com',
    color: '#1f1f1f',
    slug: 'v2ex',
    desc: '创意工作者社区',
    cat: '社区',
  },
  {
    name: '少数派',
    url: 'https://sspai.com',
    color: '#d71a18',
    desc: '高效工作，品质生活',
    cat: '社区',
  },
  { name: 'X', url: 'https://x.com', color: '#000000', slug: 'x', desc: '原 Twitter', cat: '社区' },
  {
    name: 'Reddit',
    url: 'https://www.reddit.com',
    color: '#ff4500',
    slug: 'reddit',
    desc: 'The front page of the internet',
    cat: '社区',
  },
  { name: '贴吧', url: 'https://tieba.baidu.com', color: '#3385ff', desc: '百度贴吧', cat: '社区' },
  {
    name: '虎扑',
    url: 'https://www.hupu.com',
    color: '#c60100',
    desc: '体育与步行街',
    cat: '社区',
  },

  // 视频
  {
    name: '哔哩哔哩',
    url: 'https://www.bilibili.com',
    color: '#fb7299',
    slug: 'bilibili',
    desc: '你感兴趣的视频都在 B 站',
    cat: '视频',
  },
  {
    name: 'YouTube',
    url: 'https://www.youtube.com',
    color: '#ff0000',
    slug: 'youtube',
    desc: '全球视频平台',
    cat: '视频',
  },
  {
    name: '抖音',
    url: 'https://www.douyin.com',
    color: '#161823',
    slug: 'tiktok',
    desc: '记录美好生活',
    cat: '视频',
  },
  {
    name: '爱奇艺',
    url: 'https://www.iqiyi.com',
    color: '#00be06',
    slug: 'iqiyi',
    desc: '悦享品质',
    cat: '视频',
  },
  { name: '腾讯视频', url: 'https://v.qq.com', color: '#ff6a00', desc: '不负好时光', cat: '视频' },
  { name: '优酷', url: 'https://www.youku.com', color: '#1ebeff', desc: '这世界很酷', cat: '视频' },
  {
    name: 'Netflix',
    url: 'https://www.netflix.com',
    color: '#e50914',
    slug: 'netflix',
    desc: '流媒体影视',
    cat: '视频',
  },
  { name: '斗鱼', url: 'https://www.douyu.com', color: '#ff7700', desc: '直播平台', cat: '视频' },

  // 音乐
  {
    name: '网易云音乐',
    url: 'https://music.163.com',
    color: '#e60026',
    slug: 'neteasecloudmusic',
    desc: '音乐的力量',
    cat: '音乐',
  },
  { name: 'QQ 音乐', url: 'https://y.qq.com', color: '#31c27c', desc: '听我想听', cat: '音乐' },
  {
    name: 'Spotify',
    url: 'https://open.spotify.com',
    color: '#1db954',
    slug: 'spotify',
    desc: '全球音乐流媒体',
    cat: '音乐',
  },
  {
    name: 'Apple Music',
    url: 'https://music.apple.com',
    color: '#fa243c',
    slug: 'applemusic',
    desc: '一亿首歌曲',
    cat: '音乐',
  },
  {
    name: '喜马拉雅',
    url: 'https://www.ximalaya.com',
    color: '#f86442',
    desc: '有声书与播客',
    cat: '音乐',
  },

  // 购物
  {
    name: '淘宝',
    url: 'https://www.taobao.com',
    color: '#ff5000',
    desc: '淘！我喜欢',
    cat: '购物',
  },
  { name: '京东', url: 'https://www.jd.com', color: '#e1251b', desc: '多快好省', cat: '购物' },
  {
    name: '天猫',
    url: 'https://www.tmall.com',
    color: '#ff0036',
    desc: '理想生活上天猫',
    cat: '购物',
  },
  {
    name: '拼多多',
    url: 'https://www.pinduoduo.com',
    color: '#e22e1f',
    desc: '拼着买更便宜',
    cat: '购物',
  },
  {
    name: '闲鱼',
    url: 'https://www.goofish.com',
    color: '#ffe60f',
    light: true,
    desc: '闲置交易',
    cat: '购物',
  },
  {
    name: 'Amazon',
    url: 'https://www.amazon.com',
    color: '#ff9900',
    slug: 'amazon',
    desc: '全球购物',
    cat: '购物',
  },
  {
    name: '什么值得买',
    url: 'https://www.smzdm.com',
    color: '#e62828',
    desc: '消费决策',
    cat: '购物',
  },

  // 开发
  {
    name: 'GitHub',
    url: 'https://github.com',
    color: '#181717',
    slug: 'github',
    desc: '全球代码托管',
    cat: '开发',
  },
  {
    name: '掘金',
    url: 'https://juejin.cn',
    color: '#1e80ff',
    slug: 'juejin',
    desc: '开发者社区',
    cat: '开发',
  },
  {
    name: 'Stack Overflow',
    url: 'https://stackoverflow.com',
    color: '#f48024',
    slug: 'stackoverflow',
    desc: '程序员问答',
    cat: '开发',
  },
  {
    name: 'MDN',
    url: 'https://developer.mozilla.org',
    color: '#1b1b1b',
    slug: 'mdnwebdocs',
    desc: 'Web 开发文档',
    cat: '开发',
  },
  {
    name: 'Gitee',
    url: 'https://gitee.com',
    color: '#c71d23',
    slug: 'gitee',
    desc: '国内代码托管',
    cat: '开发',
  },
  {
    name: 'CSDN',
    url: 'https://www.csdn.net',
    color: '#fc5531',
    slug: 'csdn',
    desc: '开发者社区',
    cat: '开发',
  },
  {
    name: 'npm',
    url: 'https://www.npmjs.com',
    color: '#cb3837',
    slug: 'npm',
    desc: 'JavaScript 包管理',
    cat: '开发',
  },
  {
    name: 'Vercel',
    url: 'https://vercel.com',
    color: '#000000',
    slug: 'vercel',
    desc: '前端部署平台',
    cat: '开发',
  },
  {
    name: 'Cloudflare',
    url: 'https://dash.cloudflare.com',
    color: '#f38020',
    slug: 'cloudflare',
    desc: '网络与边缘计算',
    cat: '开发',
  },
  {
    name: 'LeetCode',
    url: 'https://leetcode.cn',
    color: '#ffa116',
    slug: 'leetcode',
    desc: '算法刷题',
    cat: '开发',
  },
  {
    name: 'Can I use',
    url: 'https://caniuse.com',
    color: '#e0583a',
    desc: '浏览器兼容性',
    cat: '开发',
  },

  // 设计
  {
    name: 'Figma',
    url: 'https://www.figma.com',
    color: '#1e1e1e',
    slug: 'figma',
    desc: '协作设计工具',
    cat: '设计',
  },
  {
    name: 'Dribbble',
    url: 'https://dribbble.com',
    color: '#ea4c89',
    slug: 'dribbble',
    desc: '设计师作品社区',
    cat: '设计',
  },
  {
    name: 'Behance',
    url: 'https://www.behance.net',
    color: '#1769ff',
    slug: 'behance',
    desc: '创意作品平台',
    cat: '设计',
  },
  {
    name: '站酷',
    url: 'https://www.zcool.com.cn',
    color: '#ffe100',
    light: true,
    desc: '设计师互动平台',
    cat: '设计',
  },
  {
    name: 'Unsplash',
    url: 'https://unsplash.com',
    color: '#111111',
    slug: 'unsplash',
    desc: '免费高清图片',
    cat: '设计',
  },
  {
    name: 'Pinterest',
    url: 'https://www.pinterest.com',
    color: '#e60023',
    slug: 'pinterest',
    desc: '灵感图库',
    cat: '设计',
  },
  { name: 'Canva', url: 'https://www.canva.cn', color: '#00c4cc', desc: '在线设计', cat: '设计' },
  {
    name: 'iconfont',
    url: 'https://www.iconfont.cn',
    color: '#ff4d4f',
    desc: '阿里图标库',
    cat: '设计',
  },

  // 效率
  {
    name: 'Notion',
    url: 'https://www.notion.so',
    color: '#111111',
    slug: 'notion',
    desc: '笔记与知识库',
    cat: '效率',
  },
  {
    name: 'Gmail',
    url: 'https://mail.google.com',
    color: '#ea4335',
    slug: 'gmail',
    desc: 'Google 邮箱',
    cat: '效率',
  },
  { name: 'QQ 邮箱', url: 'https://mail.qq.com', color: '#1e9bf0', desc: '腾讯邮箱', cat: '效率' },
  {
    name: '飞书',
    url: 'https://www.feishu.cn',
    color: '#3370ff',
    desc: '先进团队，先用飞书',
    cat: '效率',
  },
  {
    name: '语雀',
    url: 'https://www.yuque.com',
    color: '#00b96b',
    desc: '专业的云端知识库',
    cat: '效率',
  },
  {
    name: '腾讯文档',
    url: 'https://docs.qq.com',
    color: '#1e6fff',
    desc: '在线协作文档',
    cat: '效率',
  },
  {
    name: 'Google 翻译',
    url: 'https://translate.google.com',
    color: '#4285f4',
    slug: 'googletranslate',
    desc: '翻译',
    cat: '效率',
  },
  {
    name: 'DeepL',
    url: 'https://www.deepl.com/translator',
    color: '#0f2b46',
    slug: 'deepl',
    desc: '精准翻译',
    cat: '效率',
  },
  { name: '百度网盘', url: 'https://pan.baidu.com', color: '#06a7ff', desc: '云存储', cat: '效率' },
  {
    name: 'Google Drive',
    url: 'https://drive.google.com',
    color: '#1a73e8',
    slug: 'googledrive',
    desc: '云端硬盘',
    cat: '效率',
  },
  {
    name: 'Trello',
    url: 'https://trello.com',
    color: '#0052cc',
    slug: 'trello',
    desc: '看板协作',
    cat: '效率',
  },

  // 资讯
  { name: '36氪', url: 'https://36kr.com', color: '#0078ff', desc: '科技创投媒体', cat: '资讯' },
  {
    name: 'IT之家',
    url: 'https://www.ithome.com',
    color: '#d22222',
    desc: '科技资讯',
    cat: '资讯',
  },
  {
    name: '虎嗅',
    url: 'https://www.huxiu.com',
    color: '#f7b500',
    light: true,
    desc: '商业资讯',
    cat: '资讯',
  },
  {
    name: 'Hacker News',
    url: 'https://news.ycombinator.com',
    color: '#ff6600',
    slug: 'ycombinator',
    desc: '黑客新闻',
    cat: '资讯',
  },
  {
    name: '澎湃新闻',
    url: 'https://www.thepaper.cn',
    color: '#00a5eb',
    desc: '专注时政与思想',
    cat: '资讯',
  },
  {
    name: '维基百科',
    url: 'https://zh.wikipedia.org',
    color: '#1d1d1d',
    slug: 'wikipedia',
    desc: '自由的百科全书',
    cat: '资讯',
  },
  {
    name: 'The Verge',
    url: 'https://www.theverge.com',
    color: '#5200ff',
    desc: '科技媒体',
    cat: '资讯',
  },

  // 生活
  {
    name: '高德地图',
    url: 'https://www.amap.com',
    color: '#1d9bff',
    desc: '地图导航',
    cat: '生活',
  },
  {
    name: '大众点评',
    url: 'https://www.dianping.com',
    color: '#ff6633',
    desc: '吃喝玩乐',
    cat: '生活',
  },
  {
    name: '美团',
    url: 'https://www.meituan.com',
    color: '#ffc300',
    light: true,
    desc: '美好生活小帮手',
    cat: '生活',
  },
  { name: '携程', url: 'https://www.ctrip.com', color: '#2577e3', desc: '旅行订票', cat: '生活' },
  { name: '12306', url: 'https://www.12306.cn', color: '#3b78d8', desc: '铁路购票', cat: '生活' },
  { name: '微信读书', url: 'https://weread.qq.com', color: '#1b88ee', desc: '阅读', cat: '生活' },
  {
    name: 'Steam',
    url: 'https://store.steampowered.com',
    color: '#171a21',
    slug: 'steam',
    desc: '游戏平台',
    cat: '生活',
  },
  {
    name: '支付宝',
    url: 'https://www.alipay.com',
    color: '#1677ff',
    slug: 'alipay',
    desc: '生活好，支付宝',
    cat: '生活',
  },
  ...BROWSER_PAGES,
];

/** 额外品牌色（不在网站库中，但常见） */
const EXTRA_BRANDS: Array<{ host: string; color: string; slug?: string }> = [
  { host: 'baidu.com', color: '#2932e1', slug: 'baidu' },
  { host: 'google.com', color: '#4285f4', slug: 'google' },
  { host: 'bing.com', color: '#0c8484', slug: 'microsoftbing' },
  { host: 'qq.com', color: '#12b7f5', slug: 'tencentqq' },
  { host: 'weixin.qq.com', color: '#07c160', slug: 'wechat' },
  { host: 'linkedin.com', color: '#0a66c2', slug: 'linkedin' },
  { host: 'instagram.com', color: '#e4405f', slug: 'instagram' },
  { host: 'facebook.com', color: '#1877f2', slug: 'facebook' },
  { host: 'telegram.org', color: '#26a5e4', slug: 'telegram' },
  { host: 'discord.com', color: '#5865f2', slug: 'discord' },
  { host: 'medium.com', color: '#111111', slug: 'medium' },
  { host: 'gitlab.com', color: '#fc6d26', slug: 'gitlab' },
  { host: 'twitch.tv', color: '#9146ff', slug: 'twitch' },
  { host: 'pixiv.net', color: '#0096fa', slug: 'pixiv' },
];

export interface BrandInfo {
  color: string;
  slug?: string;
  light?: boolean;
  name?: string;
  /** 打包在本地的官方 App 图标（来自 App Store，见 scripts/app-icons.mjs） */
  appIcon?: string;
}

function hostMatch(host: string, target: string) {
  return host === target || host.endsWith(`.${target}`);
}

const LIB_HOSTS = SITE_LIBRARY.map((s) => ({
  site: s,
  host: new URL(s.url).hostname.replace(/^www\./, ''),
}));

/** 按域名查品牌信息：精确子域优先，其次主域 */
export function lookupBrand(host: string): BrandInfo | null {
  if (!host) return null;
  if (host === 'tongyi.aliyun.com') host = 'qianwen.com';
  let best: { len: number; info: BrandInfo } | null = null;
  for (const { site, host: h } of LIB_HOSTS) {
    if (hostMatch(host, h) && (!best || h.length > best.len))
      best = {
        len: h.length,
        info: {
          color: site.color,
          slug: site.slug,
          light: site.light,
          name: site.name,
          appIcon: APP_ICONS[site.name],
        },
      };
  }
  for (const b of EXTRA_BRANDS) {
    if (hostMatch(host, b.host) && (!best || b.host.length > best.len))
      best = { len: b.host.length, info: { color: b.color, slug: b.slug } };
  }
  return best?.info ?? null;
}

/* ───────── 英文名与描述 ───────── */

/** [英文名（与中文名相同时省略）, 英文描述] */
const EN: Record<string, [string | null, string]> = {
  ChatGPT: [null, 'OpenAI assistant'],
  Claude: [null, 'AI assistant by Anthropic'],
  Gemini: [null, 'Google AI assistant'],
  DeepSeek: [null, 'DeepSeek AI'],
  Kimi: [null, 'Moonshot AI assistant'],
  豆包: ['Doubao', 'ByteDance AI'],
  通义: ['Qwen', 'Alibaba Qwen'],
  WorkBuddy: [null, 'AI workspace by Tencent'],
  扩展管理: ['Extensions', 'Manage browser extensions'],
  书签管理: ['Bookmarks', 'Organize browser bookmarks'],
  历史记录: ['History', 'Find recently visited pages'],
  浏览器设置: ['Settings', 'Open browser settings'],
  Perplexity: [null, 'AI search'],
  Midjourney: [null, 'AI art'],
  'Hugging Face': [null, 'AI model hub'],
  知乎: ['Zhihu', 'Chinese Q&A community'],
  微博: ['Weibo', 'Chinese microblogging'],
  小红书: ['RED', 'Lifestyle community'],
  豆瓣: ['Douban', 'Books, movies & music'],
  V2EX: [null, 'Community for creatives'],
  少数派: ['sspai', 'Productivity & tech'],
  X: [null, 'Formerly Twitter'],
  Reddit: [null, 'The front page of the internet'],
  贴吧: ['Tieba', 'Baidu forums'],
  虎扑: ['Hupu', 'Sports community'],
  哔哩哔哩: ['Bilibili', 'Chinese video community'],
  YouTube: [null, 'Video platform'],
  抖音: ['Douyin', 'Short videos (China)'],
  爱奇艺: ['iQIYI', 'Video streaming'],
  腾讯视频: ['Tencent Video', 'Video streaming'],
  优酷: ['Youku', 'Video streaming'],
  Netflix: [null, 'Movies & TV'],
  斗鱼: ['Douyu', 'Live streaming'],
  网易云音乐: ['NetEase Music', 'Music streaming'],
  'QQ 音乐': ['QQ Music', 'Music streaming'],
  Spotify: [null, 'Music streaming'],
  'Apple Music': [null, 'Over 100 million songs'],
  喜马拉雅: ['Ximalaya', 'Audiobooks & podcasts'],
  淘宝: ['Taobao', 'Online shopping'],
  京东: ['JD.com', 'Online shopping'],
  天猫: ['Tmall', 'Online shopping'],
  拼多多: ['Pinduoduo', 'Group buying'],
  闲鱼: ['Xianyu', 'Second-hand market'],
  Amazon: [null, 'Online shopping'],
  什么值得买: ['SMZDM', 'Deals & reviews'],
  GitHub: [null, 'Code hosting'],
  掘金: ['Juejin', 'Developer community'],
  'Stack Overflow': [null, 'Programming Q&A'],
  MDN: [null, 'Web docs'],
  Gitee: [null, 'Code hosting (China)'],
  CSDN: [null, 'Developer community'],
  npm: [null, 'JavaScript packages'],
  Vercel: [null, 'Frontend deployment'],
  Cloudflare: [null, 'Network & edge'],
  LeetCode: [null, 'Coding practice'],
  'Can I use': [null, 'Browser support tables'],
  Figma: [null, 'Collaborative design'],
  Dribbble: [null, 'Design showcase'],
  Behance: [null, 'Creative portfolios'],
  站酷: ['ZCOOL', 'Design community'],
  Unsplash: [null, 'Free photos'],
  Pinterest: [null, 'Inspiration'],
  Canva: [null, 'Online design'],
  iconfont: [null, 'Icon library'],
  Notion: [null, 'Notes & wiki'],
  Gmail: [null, 'Google mail'],
  'QQ 邮箱': ['QQ Mail', 'Tencent mail'],
  飞书: ['Lark', 'Team collaboration'],
  语雀: ['Yuque', 'Knowledge base'],
  腾讯文档: ['Tencent Docs', 'Online documents'],
  'Google 翻译': ['Google Translate', 'Translation'],
  DeepL: [null, 'Accurate translation'],
  百度网盘: ['Baidu Netdisk', 'Cloud storage'],
  'Google Drive': [null, 'Cloud storage'],
  Trello: [null, 'Kanban boards'],
  '36氪': ['36Kr', 'Tech & startups'],
  IT之家: ['ITHome', 'Tech news'],
  虎嗅: ['Huxiu', 'Business news'],
  'Hacker News': [null, 'Tech news'],
  澎湃新闻: ['The Paper', 'News'],
  维基百科: ['Wikipedia', 'The free encyclopedia'],
  'The Verge': [null, 'Tech media'],
  高德地图: ['Amap', 'Maps'],
  大众点评: ['Dianping', 'Local reviews'],
  美团: ['Meituan', 'Local services'],
  携程: ['Trip.com', 'Travel booking'],
  '12306': [null, 'China rail tickets'],
  微信读书: ['WeRead', 'Reading'],
  Steam: [null, 'Games'],
  支付宝: ['Alipay', 'Payments'],
};

/** 网站在当前语言下的显示名 */
export function siteName(s: Pick<LibrarySite, 'name'>): string {
  if (getLang() === 'en') return EN[s.name]?.[0] ?? s.name;
  return s.name === '通义' ? '千问' : s.name;
}

/** 网站在当前语言下的描述 */
export function siteDesc(s: Pick<LibrarySite, 'name' | 'desc'>): string {
  return getLang() === 'en' ? (EN[s.name]?.[1] ?? s.desc) : s.desc;
}
