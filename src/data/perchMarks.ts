// 栖点「微光」绘制规格。画布 100 × 100，图形通常占 62–72，圆角由桌面设置控制。
// 未指定 mark 时沿用随包的品牌路径。只允许这里的静态绘图指令进入 SVG。
interface PerchMark {
  paper?: [string, string];
  ink?: string;
  size?: number;
  mark?: string;
  /** 只有靠颜色分隔细节时才需要另画单色轮廓。 */
  stencil?: string;
  /** 使用已打包的单色品牌路径时指定其尺寸。 */
  stencilSize?: number;
}

const pearl: [string, string] = ['#ffffff', '#e5edff'];
const midnight: [string, string] = ['#32394d', '#10111c'];

function shape(d: string, fill = 'currentColor') {
  return `<path fill="${fill}" d="${d}"/>`;
}

function line(d: string, width = 7, stroke = 'currentColor') {
  return `<path fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`;
}

function dot(x: number, y: number, r: number, color = 'currentColor') {
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
}

// 彩色版保留嵌色，单色版把同一处镂空。SVG 分别作为独立图片加载，遮罩 ID 不会冲突。
function inlay(body: string, details: (ink?: string) => string, front = '') {
  return {
    mark: body + details() + front,
    stencil: `<mask id="cut" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100"><rect width="100" height="100" fill="white"/>${details('black')}</mask><g mask="url(#cut)">${body}</g>${front}`,
  };
}

function blend(top: string, bottom: string) {
  return `<linearGradient id="accent" x2=".3" y2="1"><stop stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>`;
}
const accent = 'url(#accent)';

// 旧版简约模式也使用这个轮廓。
export const whale =
  'M2 21C2 13 8 8 16 8c9 0 13 9 19 10-3-4-3-9-1-13 4 1 6 4 7 7 2-2 4-3 7-3 0 6-3 10-8 12-2 9-9 15-20 15C10 36 2 29 2 21Zm5 2c4 7 12 10 21 7-9 0-11-8-15-9-2-1-4 0-6 2Zm6-7a1.6 1.6 0 1 0 3.2 0 1.6 1.6 0 1 0-3.2 0Z';
export const fin = 'M24 13Q25 6 18 2C18 7 15 9 14 11Z';

export const PERCH_MARKS: Partial<Record<string, PerchMark>> = {
  ChatGPT: { paper: ['#22ccb0', '#007467'], size: 69 },
  Claude: { paper: ['#fffaf0', '#ffdfc8'], ink: '#d55c34', size: 71 },
  Gemini: {
    paper: pearl,
    mark:
      `<linearGradient id="star" x2=".8" y2=".65"><stop stop-color="#ff665d"/><stop offset=".4" stop-color="#b274ec"/><stop offset=".8" stop-color="#467aff"/><stop offset="1" stop-color="#00bfeb"/></linearGradient>` +
      shape('M50 11Q56 44 89 50Q56 56 50 89Q44 56 11 50Q44 44 50 11', 'url(#star)'),
  },
  DeepSeek: {
    paper: pearl,
    mark:
      blend('#49abff', '#3944ee') +
      `<g transform="translate(9 19) scale(1.64)" fill="${accent}"><path fill-rule="evenodd" d="${whale}"/><path d="${fin}"/></g>` +
      dot(24, 28, 4, '#73caff') +
      dot(31, 19, 2.5, '#418bff'),
  },
  Kimi: {
    paper: midnight,
    mark: shape('M23 22H37V47L57 22H74L51 50L75 78H56L37 55V78H23Z') + dot(77, 19, 7, '#55aaff'),
  },
  WorkBuddy: {
    paper: ['#39dcb4', '#019b80'],
    mark:
      line('M18 35L31 71Q33 77 37 70L51 43L63 69Q66 77 70 69L82 35', 11) +
      shape('M52 12Q54 24 65 26Q54 28 52 40Q49 28 39 26Q49 24 52 12', '#e1ff9c'),
  },
  扩展管理: {
    paper: pearl,
    ink: '#4879ee',
    mark: shape(
      'M29 24H41C36 5 64 5 59 24H72Q78 24 78 30V42C96 36 96 65 78 59V73Q78 79 72 79H59C65 61 35 61 41 79H28Q22 79 22 73V60C40 66 40 36 22 42V31Q22 24 29 24Z',
    ),
  },
  书签管理: {
    paper: ['#fffefa', '#fff0d8'],
    ink: '#f59b15',
    ...inlay(
      shape('M24 27Q24 17 34 17H66Q76 17 76 27V79Q76 86 70 82L50 69L30 82Q24 86 24 79Z'),
      (ink) =>
        shape('M50 27L55 37L66 39L58 47L60 58L50 53L40 58L42 47L34 39L45 37Z', ink ?? '#fff'),
    ),
  },
  历史记录: {
    paper: ['#fcffff', '#d8f8ff'],
    ink: '#059ebd',
    mark: line('M19 43A31 31 0 1 1 24 68M18 26V44H36M51 33V51L63 58', 8),
  },
  浏览器设置: {
    paper: pearl,
    ink: '#606e87',
    mark:
      '<circle cx="50" cy="50" r="21" fill="none" stroke="currentColor" stroke-width="13"/>' +
      Array.from(
        { length: 8 },
        (_, i) => `<g transform="rotate(${i * 45} 50 50)">${line('M50 22V26', 14)}</g>`,
      ).join(''),
  },
  豆包: {
    paper: ['#69c8ff', '#4a56f1'],
    ...inlay(
      shape('M50 20C73 20 84 34 84 49S71 77 50 77Q42 77 36 75L21 81L24 67C7 48 20 20 50 20'),
      (ink) =>
        line('M38 44v7M62 44v7', 7, ink ?? '#3f55bf') +
        line('M45 59q5 4 10 0', 4, ink ?? '#f57867'),
    ),
  },
  通义: {
    paper: ['#9987ff', '#5030df'],
    mark: [0, 120, 240]
      .map(
        (a) =>
          `<g transform="rotate(${a} 50 50)">${line('M25 48L43 17H57L75 48M43 17L56 40', 6)}</g>`,
      )
      .join(''),
  },
  Perplexity: { paper: ['#337b83', '#092c37'], size: 68 },
  Midjourney: {
    paper: pearl,
    ink: '#203659',
    mark:
      shape('M46 14Q56 39 46 62L19 64Q43 44 46 14M52 22Q71 36 78 58L54 61Q61 43 52 22') +
      line('M16 71Q31 86 50 76T84 69', 5, '#318afb'),
  },
  'Hugging Face': { paper: ['#ffe87e', '#ffb627'], size: 72 },
  知乎: {
    paper: ['#29b9ff', '#0656f9'],
    mark: line(
      'M28 21Q25 31 18 38M26 28H47M17 49H48M35 29V48Q35 66 18 78M34 56L48 73M58 28H81V70H68L60 77V70H58Z',
      6.6,
    ),
  },
  微博: { paper: ['#ff7949', '#e21732'], size: 72 },
  小红书: { paper: ['#ff526b', '#ee003b'], size: 77 },
  豆瓣: { paper: ['#48c996', '#087654'], size: 62 },
  V2EX: { paper: midnight, size: 59 },
  少数派: {
    paper: ['#ff634f', '#c60f31'],
    ...inlay(dot(50, 50, 33), (ink) =>
      line('M62 38C62 26 37 26 37 40S63 47 63 60S38 74 38 62', 7, ink ?? '#eb3335'),
    ),
  },
  X: { paper: midnight, size: 58 },
  Reddit: { paper: ['#ff8c3a', '#fb3609'], size: 68 },
  贴吧: {
    paper: ['#65b7ff', '#1554ef'],
    ...inlay(shape('M19 23H81V70H50L31 81V70H19Z'), (ink) =>
      line('M34 39H66M34 53H55', 6, ink ?? '#397afa'),
    ),
  },
  虎扑: {
    paper: ['#ff5748', '#ab0223'],
    ...inlay(dot(50, 50, 33), (ink) =>
      line('M19 49H81M50 18V82M27 26Q53 50 27 74M73 26Q47 50 73 74', 4.5, ink ?? '#da2128'),
    ),
  },
  哔哩哔哩: {
    paper: ['#ff9eb5', '#f63f82'],
    ...inlay(
      line('M32 20L43 31M68 20L57 31', 7) +
        shape('M32 28H68Q85 28 85 45V63Q85 80 68 80H32Q15 80 15 63V45Q15 28 32 28'),
      (ink) => `<rect x="23" y="36" width="54" height="36" rx="9" fill="${ink ?? '#ff6293'}"/>`,
      line('M37 49V56M63 49V56', 7) + line('M45 60Q50 65 55 60', 3.5),
    ),
  },
  YouTube: {
    stencilSize: 73,
    paper: pearl,
    mark:
      blend('#ff493d', '#f30020') +
      shape('M50 24C82 24 87 25 87 50S82 76 50 76S13 75 13 50S18 24 50 24', accent) +
      shape('M43 38L64 50L43 62Z'),
  },
  抖音: {
    stencil: line('M52 26V62A14 14 0 1 1 39 48M52 25Q57 40 72 40', 11),
    paper: midnight,
    mark: ['#22eff7', '#ff315f', '#fff']
      .map((color, index) => {
        const shift = [-3, 3, 0][index];
        return `<g transform="translate(${shift} ${shift})">${line('M52 26V62A14 14 0 1 1 39 48M52 25Q57 40 72 40', 11, color)}</g>`;
      })
      .join(''),
  },
  爱奇艺: {
    paper: ['#67e551', '#009761'],
    mark:
      line(
        'M19 27H81Q86 27 86 33V67Q86 73 81 73H19Q14 73 14 67V33Q14 27 19 27M25 44V58M57 40L64 50L71 40M64 50V59M78 44V58M50 50a9 10 0 1 1-18 0a9 10 0 1 1 18 0M44 55L51 62',
        4.2,
      ) +
      dot(25, 38, 2.3) +
      dot(78, 38, 2.3),
  },
  腾讯视频: {
    stencil:
      line('M26 24Q26 16 34 20L81 46Q87 50 81 54L34 80Q26 84 26 76Z', 8) +
      shape('M42 38L64 50L42 62Z'),
    paper: pearl,
    mark:
      shape('M21 25Q21 10 36 18L83 43Q94 50 83 57L36 82Q21 90 21 75Z', '#21c3ff') +
      shape('M28 33Q28 17 43 26L83 47Q89 50 83 54L43 75Q28 84 28 68Z', '#50d281') +
      shape('M39 35Q39 31 44 34L70 48Q74 50 70 52L44 66Q39 69 39 65Z', '#ff9818'),
  },
  优酷: {
    paper: pearl,
    mark:
      line('M29 30V70Q29 80 39 75L76 54', 12, '#29b8ff') +
      line('M29 30Q29 20 39 25L76 46Q82 50 76 54L56 65', 12, '#ff3868'),
  },
  Netflix: { paper: ['#352333', '#080810'], ink: '#ff2c40', size: 61 },
  斗鱼: {
    paper: ['#ffa43b', '#ff4911'],
    ...inlay(
      shape('M16 50Q36 12 66 40L84 30V70L66 60Q36 88 16 50'),
      (ink) => dot(36, 47, 5, ink ?? '#fd701c'),
      dot(23, 26, 5),
    ),
  },
  网易云音乐: {
    paper: ['#ff655d', '#e70031'],
    mark: line(
      'M64 23C57 15 44 19 44 32C44 40 59 47 59 56C59 69 39 70 36 56C32 38 68 30 77 51C87 77 49 93 28 73C12 57 20 35 32 30',
      7,
    ),
  },
  'QQ 音乐': {
    paper: ['#45e4bd', '#009b6e'],
    ...inlay(
      dot(50, 50, 34),
      (ink) => dot(50, 50, 25, ink ?? '#22c591'),
      shape('M48 32L67 40V49L55 44V58C55 71 34 71 34 60Q34 51 48 52Z', '#fff775'),
    ),
  },
  Spotify: { paper: ['#24453c', '#0b151c'], ink: '#43ee88', size: 69 },
  'Apple Music': {
    paper: ['#ff7684', '#f3134d'],
    mark: shape(
      'M41 29L76 21V65C76 80 54 81 54 70Q54 61 68 61V39L49 43V71C49 86 25 87 25 75Q25 66 41 66Z',
    ),
  },
  喜马拉雅: {
    paper: ['#ff8f4e', '#f43f2f'],
    mark: line('M20 45V55M32 34V66M44 23V77M56 37V63M68 29V71M80 43V57', 7),
  },
  淘宝: {
    paper: ['#ff9a34', '#ff4304'],
    mark: line(
      'M16 23L25 30M14 42L23 48M14 77Q23 69 27 58M45 18Q41 31 32 38M42 25H84L81 70Q81 84 65 80M48 37L40 48M47 40H69M36 54H72M55 41V69M40 62V71L69 67M66 62L71 71',
      5.9,
    ),
  },
  京东: {
    paper: ['#ff6164', '#c70624'],
    mark: line('M19 33H38V58Q38 76 17 67M53 31V69H64C89 69 89 31 64 31Z', 9),
  },
  天猫: {
    paper: ['#ff4066', '#ec0039'],
    ...inlay(
      shape('M17 28L34 37Q50 33 66 37L83 28V65Q51 83 17 65Z', '#241b2d'),
      (ink) => dot(35, 53, 6, ink) + dot(65, 53, 6, ink) + shape('M45 58H55L50 63Z', ink),
    ),
  },
  拼多多: {
    paper: ['#ff6053', '#d40529'],
    ...inlay(shape('M50 80L20 50C1 29 32 8 50 31C68 8 99 29 80 50Z'), (ink) =>
      line('M26 58L58 26M42 74L74 42M28 26L66 64M58 24L79 45', 3.5, ink ?? '#ef3043'),
    ),
  },
  闲鱼: {
    paper: ['#fff475', '#ffce09'],
    ink: '#292236',
    ...inlay(
      shape('M14 47Q37 18 65 41L83 26V67L65 56Q37 77 14 47'),
      (ink) => dot(35, 45, 5, ink ?? '#ffe741'),
      line('M31 76Q44 70 58 76', 5),
    ),
  },
  Amazon: { paper: ['#394861', '#131d30'], size: 67, ink: '#ffb543' },
  什么值得买: {
    paper: ['#ff6066', '#d30525'],
    mark: line(
      'M32 20L16 45M26 34V79M40 30H79M58 20V40M44 76V41H73V76M45 53H72M45 65H72M36 77H82',
      5.7,
    ),
  },
  GitHub: { paper: ['#434961', '#0e0e1e'], size: 69 },
  掘金: { paper: ['#56bbff', '#1953f2'], size: 69 },
  'Stack Overflow': { paper: ['#fffdfa', '#ffebd6'], ink: '#e56912', size: 65 },
  Figma: {
    stencilSize: 68,
    paper: midnight,
    mark:
      shape('M50 17H39A11 11 0 0 0 39 39H50Z', '#ff5946') +
      shape('M50 17H61A11 11 0 0 1 61 39H50Z', '#ff9989') +
      shape('M50 39H39A11 11 0 0 0 39 61H50Z', '#bc87ff') +
      dot(61, 50, 11, '#36c9ff') +
      shape('M50 61H39A11 11 0 1 0 50 72Z', '#26e2b2'),
  },
  MDN: { paper: midnight },
  Gitee: { paper: ['#fc5259', '#ac0722'] },
  CSDN: { paper: ['#ff8354', '#e0391e'], size: 74 },
  npm: { paper: ['#f76559', '#b41929'] },
  Vercel: { paper: ['#323445', '#04040e'] },
  Cloudflare: { paper: ['#ffac39', '#e65a00'], size: 72 },
  LeetCode: { paper: ['#ffbb41', '#fa7707'] },
  Dribbble: { paper: ['#ff84ba', '#ce2165'] },
  Behance: { paper: ['#56a7ff', '#0a40ed'] },
  Unsplash: { paper: midnight, size: 58 },
  Pinterest: { paper: ['#ff5264', '#c90023'] },
  'Google 翻译': { paper: ['#68baff', '#195cea'] },
  DeepL: { paper: ['#286486', '#091a37'] },
  Trello: { paper: ['#269bff', '#094ab9'] },
  'Hacker News': { paper: ['#ffad4d', '#f95709'] },
  'Can I use': {
    paper: ['#ff9561', '#de422b'],
    mark: line('M30 37C30 14 71 14 71 37C71 51 50 49 50 60', 10) + dot(50, 77, 6),
  },
  站酷: {
    paper: ['#fff15d', '#ffc411'],
    ink: '#1e2031',
    mark: line('M17 34H44L17 66H44M82 39C70 24 55 33 55 50S70 76 82 61', 8),
  },
  Canva: {
    paper: ['#04d5d7', '#7a2bed'],
    mark: line('M67 41C80 16 53 13 38 33C15 64 38 96 69 62', 8),
  },
  iconfont: {
    paper: ['#ff8583', '#f22b56'],
    mark: dot(50, 29, 8) + line('M50 49V74M34 74H66M38 49H50', 9),
  },
  Notion: { paper: pearl, ink: '#202334' },
  Gmail: {
    stencilSize: 65,
    paper: pearl,
    mark:
      line('M20 69V31L50 54L80 31V69', 12, '#e83d38') +
      line('M20 45V69', 12, '#4385ed') +
      line('M80 45V69', 12, '#19a568') +
      line('M80 45V31', 12, '#ffb71b'),
  },
  'QQ 邮箱': {
    paper: ['#66daff', '#1470ef'],
    ...inlay(`<rect x="15" y="25" width="70" height="50" rx="10" fill="#fff"/>`, (ink) =>
      line('M21 35L45 53Q50 57 55 53L79 35', 6, ink ?? '#3198fb'),
    ),
  },
  飞书: {
    stencil: shape('M12 45L86 16L40 56ZM46 62L86 16L57 86Z'),
    paper: pearl,
    mark:
      shape('M12 45L85 17L57 86L41 60Z', '#2476ff') +
      shape('M12 45L85 17L41 60Z', '#3edcc4') +
      shape('M41 60L85 17L49 69L36 77Z', '#184ec6'),
  },
  语雀: {
    paper: ['#52e4ad', '#009573'],
    mark: shape('M15 29Q35 24 47 35V79Q36 68 15 71ZM85 29Q65 24 53 35V79Q64 68 85 71Z'),
  },
  腾讯文档: {
    paper: ['#6dc8ff', '#1659ef'],
    ...inlay(
      shape('M23 17H58L77 36V83H23Z'),
      (ink) =>
        shape('M58 17V36H77Z', ink ?? '#b6dcff') + line('M36 49H64M36 62H55', 6, ink ?? '#3987fc'),
    ),
  },
  百度网盘: {
    paper: ['#56cdff', '#2155fa'],
    mark: line('M53 36C38 12 12 39 25 58Q36 73 50 51Q69 24 78 46C88 71 57 82 48 65', 11),
  },
  'Google Drive': {
    stencilSize: 68,
    paper: pearl,
    mark:
      shape('M39 20H61L29 76L17 57Z', '#12ae75') +
      shape('M39 20H61L83 57H61Z', '#ffbb03') +
      shape('M17 57H83L71 76H29Z', '#3888ff') +
      shape('M39 20H61L50 39Z', '#f35040') +
      shape('M17 57H39L29 76Z', '#187960') +
      shape('M61 57H83L71 76Z', '#2856bd'),
  },
  '36氪': {
    paper: ['#53bbff', '#1957f4'],
    mark: line(
      'M15 35C19 25 40 26 40 39Q40 50 27 50C47 50 45 71 29 71Q18 71 15 64M77 32C63 22 55 40 55 56C55 75 81 76 81 58C81 44 65 42 55 55',
      7,
    ),
  },
  IT之家: {
    paper: ['#ff5652', '#b6072c'],
    mark: line('M18 30H36M27 30V70M18 70H36M49 30H81M65 30V70', 9),
  },
  虎嗅: {
    paper: ['#ffe573', '#ffb91e'],
    ink: '#231d28',
    ...inlay(shape('M14 21L37 30H63L86 21L78 61L50 82L22 61Z'), (ink) =>
      shape('M26 40L43 48L40 53L29 49ZM74 40L57 48L60 53L71 49ZM43 60H57L50 67Z', ink ?? '#ffcc39'),
    ),
  },
  澎湃新闻: {
    paper: ['#35d4f7', '#006fbf'],
    mark: line('M17 40Q34 21 50 35T83 30M17 57Q34 38 50 52T83 47M17 74Q34 55 50 69T83 64', 7),
  },
  维基百科: { paper: pearl, ink: '#17192a', size: 72 },
  'The Verge': { paper: ['#984aff', '#4400db'], mark: line('M16 24H84L50 81ZM30 45H72L50 24Z', 6) },
  高德地图: {
    stencil: shape('M13 48L80 17L43 54ZM49 59L80 17L56 86Z'),
    paper: ['#51c9ff', '#1c60fa'],
    mark: shape('M13 48L80 17L56 86L44 58Z') + shape('M44 58L80 17L56 86Z', '#7df0c1'),
  },
  大众点评: {
    paper: ['#ff9758', '#ff4a13'],
    ...inlay(dot(50, 50, 33), (ink) =>
      shape('M50 26L57 42L75 44L61 55L65 72L50 63L35 72L39 55L25 44L43 42Z', ink ?? '#ff7134'),
    ),
  },
  美团: {
    paper: ['#ffeb6a', '#ffc40a'],
    ink: '#32272a',
    mark: line('M20 68V32L35 51L50 32V68M61 32H83M72 32V68', 7),
  },
  携程: {
    paper: ['#46c4ff', '#1944c8'],
    mark: shape(
      'M17 61L24 57L35 60L48 46L18 31L26 24L61 33L74 20Q88 11 83 26L68 41L76 75L68 83L54 54L40 67L43 78L37 84Z',
    ),
  },
  '12306': {
    paper: ['#5fbcff', '#2444ac'],
    ...inlay(
      `<rect x="24" y="16" width="52" height="54" rx="13" fill="#fff"/>`,
      (ink) =>
        `<rect x="31" y="26" width="38" height="20" rx="4" fill="${ink ?? '#3876de'}"/>` +
        dot(37, 58, 5, ink ?? '#3876de') +
        dot(63, 58, 5, ink ?? '#3876de'),
      line('M38 67L26 82M62 67L74 82', 6),
    ),
  },
  微信读书: {
    paper: ['#59cbff', '#1652e9'],
    mark: shape('M17 24L47 36V78L17 66ZM83 24L53 36V78L83 66Z') + dot(50, 23, 7, '#9efaff'),
  },
  Steam: { paper: ['#295680', '#0a1a30'] },
};
