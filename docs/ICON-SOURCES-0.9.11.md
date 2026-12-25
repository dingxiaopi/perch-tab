# 栖点 v0.9.11 图标来源清单

2026-12-24 · 对应提交 `0f2af2e`。结论与整改建议见[素材核验报告](ASSET-AUDIT-0.9.11.md)。本表用于定位要替换的资源，链接本身不代表获得许可。

## 随包分发的 59 条矢量路径

逐条比对 [brandIcons.ts](../src/data/brandIcons.ts) 与锁定的 Simple Icons 13.21.0 的 `slug` 和 `path`，59 条路径全部一致，也都能在候选 ZIP 的 JavaScript 中找到。来源和指南栏来自[对应版本的图标元数据](https://github.com/simple-icons/simple-icons/blob/13.21.0/_data/simple-icons.json)，其中 28 项列出品牌指南，仅豆瓣带独立的许可字段。标注「未列」指数据包没有记录，不能据此推断授权情况。品牌官网链接可能随时间变更。

「另绘」表示[微光规格](../src/data/perchMarks.ts)有独立的 `mark`，同款图标的简约版或搜索入口仍可能使用原路径。另绘的图形也要核对商标与品牌规范。搜索映射见[搜索设置](../src/lib/search.ts)，域名映射见[网站库](../src/data/sites.ts)。图形默认经过[微光渲染](../src/lib/perchIcons.ts)，此外需检查[单色、玻璃与图标回退](../src/components/shell/SiteIcon.tsx)。

| 路径键 / 来源 | 使用位置 | 包内指南或许可 | 建议 |
| --- | --- | --- | --- |
| [`alipay`](https://global.alipay.com/docs/ac/website_hk/design) | 支付宝 | [指南](https://global.alipay.com/docs/ac/website_hk/design) | 待核品牌条款 |
| [`amazon`](https://www.amazon.com) | Amazon | 未列 | 待核品牌条款 |
| [`applemusic`](https://www.apple.com/itunes/marketing-on-music/identity-guidelines.html#apple-music-icon) | Apple Music（另绘） | 未列 | 避免用官方产品图形，改用通用音符 |
| [`baidu`](https://www.baidu.com) | baidu.com、搜索 | 未列 | 待核品牌条款 |
| [`behance`](https://www.behance.net) | Behance | 未列 | 待核品牌条款 |
| [`bilibili`](https://www.bilibili.com) | 哔哩哔哩（另绘）、搜索 | 未列 | 待核品牌条款 |
| [`claude`](https://claude.ai) | Claude | 未列 | 待核品牌条款 |
| [`cloudflare`](https://www.cloudflare.com/logo/) | Cloudflare | [指南](https://www.cloudflare.com/trademark/) | 无书面许可用文字 |
| [`csdn`](https://www.csdn.net/company/index.html) | CSDN | 未列 | 待核品牌条款 |
| [`deepl`](https://www.deepl.com/press.html) | DeepL | 未列 | 待核品牌条款 |
| [`discord`](https://discord.com/branding) | discord.com | [指南](https://discord.com/branding) | 待核品牌条款 |
| [`douban`](https://www.douban.com/about) | 豆瓣、搜索 | [单独条款](https://www.douban.com/about/legal#info_data) | 先移除标志，保留文字链接 |
| [`dribbble`](https://dribbble.com/branding) | Dribbble | 未列 | 待核品牌条款 |
| [`duckduckgo`](https://duckduckgo.com) | 搜索 | 未列 | 待核品牌条款 |
| [`facebook`](https://about.meta.com/brand/resources/facebook/logo) | facebook.com | [指南](https://about.meta.com/brand/resources/facebook/logo) | 待核品牌条款 |
| [`figma`](https://www.figma.com/using-the-figma-brand/) | Figma（另绘） | [指南](https://www.figma.com/using-the-figma-brand/) | 避免重绘或修改标志 |
| [`gitee`](https://gitee.com/about_us) | Gitee | 未列 | 待核品牌条款 |
| [`github`](https://github.com/logos) | GitHub、搜索、趋势组件 | [指南](https://github.com/logos) | 允许指向 GitHub 的特定用途，去除特效 |
| [`gitlab`](https://about.gitlab.com/press/press-kit/) | gitlab.com | [指南](https://about.gitlab.com/handbook/marketing/corporate-marketing/brand-activation/trademark-guidelines/) | 待核品牌条款 |
| [`gmail`](https://fonts.gstatic.com/s/i/productlogos/gmail_2020q4/v8/192px.svg) | Gmail（另绘） | 未列 | 核对产品图标规范 |
| [`google`](https://partnermarketinghub.withgoogle.com) | google.com、搜索 | [指南](https://about.google/brand-resource-center/brand-elements/) | 核对 Google 品牌使用场景 |
| [`googledrive`](https://developers.google.com/drive/web/branding) | Google Drive（另绘） | 未列 | 核对产品图标规范 |
| [`googlegemini`](https://gemini.google.com) | Gemini（另绘） | 未列 | 核对产品图标规范 |
| [`googletranslate`](https://commons.wikimedia.org/wiki/File:Google_Translate_logo.svg) | Google 翻译 | 未列 | 核对产品图标规范 |
| [`huggingface`](https://huggingface.co/brand) | Hugging Face | [指南](https://huggingface.co/brand) | 待核品牌条款 |
| [`instagram`](https://about.meta.com/brand/resources/instagram) | instagram.com | [指南](https://about.meta.com/brand/resources/instagram) | 待核品牌条款 |
| [`juejin`](https://juejin.cn) | 掘金 | 未列 | 待核品牌条款 |
| [`leetcode`](https://leetcode.com/store) | LeetCode | 未列 | 待核品牌条款 |
| [`linkedin`](https://brand.linkedin.com) | linkedin.com | [指南](https://brand.linkedin.com/policies) | 核对标志授权条件 |
| [`mdnwebdocs`](https://github.com/mdn/yari/blob/77e6cda02f7013219e9da27a00b9424085e60fdb/client/src/assets/mdn-logo.svg) | MDN | 未列 | 待核品牌条款 |
| [`medium`](https://medium.design/logos-and-brand-guidelines-f1a01a733592) | medium.com | [指南](https://medium.design/logos-and-brand-guidelines-f1a01a733592) | 待核品牌条款 |
| [`neteasecloudmusic`](https://y.music.163.com/m) | 网易云音乐（另绘） | 未列 | 待核品牌条款 |
| [`netflix`](https://brand.netflix.com/en/assets/brand-symbol) | Netflix | [指南](https://brand.netflix.com/en/assets/brand-symbol) | 待核品牌条款 |
| [`notion`](https://www.notion.so) | Notion | 未列 | 待核品牌条款 |
| [`npm`](https://www.npmjs.com) | npm | [指南](https://docs.npmjs.com/policies/logos-and-usage) | 待核品牌条款 |
| [`openai`](https://openai.com/brand) | ChatGPT | [指南](https://openai.com/brand) | 核实新版标志与颜色，不加特效 |
| [`perplexity`](https://www.perplexity.ai) | Perplexity、搜索 | 未列 | 待核品牌条款 |
| [`pinterest`](https://business.pinterest.com/en/brand-guidelines) | Pinterest | [指南](https://business.pinterest.com/en/brand-guidelines) | 待核品牌条款 |
| [`pixiv`](https://policies.pixiv.net/en.html#brand) | pixiv.net | [指南](https://policies.pixiv.net/en.html#brand) | 待核品牌条款 |
| [`reddit`](https://www.redditinc.com/brand) | Reddit | [指南](https://www.redditinc.com/brand) | 待核品牌条款 |
| [`sinaweibo`](https://en.wikipedia.org/wiki/Sina_Weibo) | 微博 | 未列 | 待核品牌条款 |
| [`spotify`](https://developer.spotify.com/documentation/general/design-and-branding/#using-our-logo) | Spotify | [指南](https://developer.spotify.com/documentation/general/design-and-branding/#using-our-logo) | 核对官方颜色和留白 |
| [`stackoverflow`](https://stackoverflow.design/brand/logo/) | Stack Overflow | [指南](https://stackoverflow.com/legal/trademark-guidance) | 待核品牌条款 |
| [`steam`](https://partner.steamgames.com/doc/marketing/branding) | Steam | [指南](https://partner.steamgames.com/doc/marketing/branding) | 待核品牌条款 |
| [`telegram`](https://telegram.org/tour/screenshots) | telegram.org | 未列 | 待核品牌条款 |
| [`tencentqq`](https://en.wikipedia.org/wiki/File:Tencent_QQ.svg) | qq.com | [指南](https://qq.design/brand/BrandDesign/Logo) | 待核品牌条款 |
| [`tiktok`](https://tiktok.com) | 抖音（另绘） | 未列 | 待核品牌条款 |
| [`trello`](https://atlassian.design/resources/logo-library) | Trello | [指南](https://atlassian.design/foundations/logos) | 待核品牌条款 |
| [`twitch`](https://brand.twitch.tv) | twitch.tv | [指南](https://brand.twitch.tv) | 待核品牌条款 |
| [`unsplash`](https://unsplash.com) | Unsplash | 未列 | 待核品牌条款 |
| [`v2ex`](https://www.v2ex.com) | V2EX | 未列 | 待核品牌条款 |
| [`vercel`](https://vercel.com/design/brands) | Vercel | [指南](https://vercel.com/design/brands) | 待核品牌条款 |
| [`wechat`](https://wechat.design/tool/brand) | weixin.qq.com | [指南](https://wechat.design/brand/main-brand) | 待核品牌条款 |
| [`wikipedia`](https://commons.wikimedia.org/wiki/File:Wikipedia-logo-v2.svg) | 维基百科 | 未列 | 待核品牌条款 |
| [`x`](https://x.com) | X | [指南](https://about.x.com/en/who-we-are/brand-toolkit) | 待核品牌条款 |
| [`xiaohongshu`](https://pro.xiaohongshu.com) | 小红书、搜索 | 未列 | 待核品牌条款 |
| [`ycombinator`](https://www.ycombinator.com/press) | Hacker News | 未列 | 待核品牌条款 |
| [`youtube`](https://www.youtube.com/howyoutubeworks/resources/brand-resources/#logos-icons-and-colors) | YouTube（另绘）、搜索 | [指南](https://www.youtube.com/howyoutubeworks/resources/brand-resources/#logos-icons-and-colors) | 核对播放图形与颜色，优先用通用视频图标 |
| [`zhihu`](https://www.zhihu.com) | 知乎（另绘）、搜索 | 未列 | 待核品牌条款 |

## 其余 45 个另绘入口

90 个入口中，35 个默认使用随包路径，10 个有路径且另绘，以下 45 个只在本地定义主图形。另有两个搜索配置键 `microsoftbing` 和 `microsofttranslator` 未匹配到本版 Simple Icons 路径，不计入 59 条。入口名称、图形标识和链接目标应分开判断。

| 入口 | 类别 | 目标主机或浏览器页面 | 建议 |
| --- | --- | --- | --- |
| DeepSeek | AI | `chat.deepseek.com` | 核对相似度，必要时改用文字或通用图形 |
| Kimi | AI | `kimi.moonshot.cn` | 核对相似度，必要时改用文字或通用图形 |
| 豆包 | AI | `www.doubao.com` | 核对相似度，必要时改用文字或通用图形 |
| 通义 | AI | `www.qianwen.com` | 核对相似度，必要时改用文字或通用图形 |
| WorkBuddy | AI | `www.workbuddy.cn` | 核对相似度，必要时改用文字或通用图形 |
| Midjourney | AI | `www.midjourney.com` | 核对相似度，必要时改用文字或通用图形 |
| 少数派 | 社区 | `sspai.com` | 核对相似度，必要时改用文字或通用图形 |
| 贴吧 | 社区 | `tieba.baidu.com` | 核对相似度，必要时改用文字或通用图形 |
| 虎扑 | 社区 | `www.hupu.com` | 核对相似度，必要时改用文字或通用图形 |
| 爱奇艺 | 视频 | `www.iqiyi.com` | 核对相似度，必要时改用文字或通用图形 |
| 腾讯视频 | 视频 | `v.qq.com` | 核对相似度，必要时改用文字或通用图形 |
| 优酷 | 视频 | `www.youku.com` | 核对相似度，必要时改用文字或通用图形 |
| 斗鱼 | 视频 | `www.douyu.com` | 核对相似度，必要时改用文字或通用图形 |
| QQ 音乐 | 音乐 | `y.qq.com` | 核对相似度，必要时改用文字或通用图形 |
| 喜马拉雅 | 音乐 | `www.ximalaya.com` | 核对相似度，必要时改用文字或通用图形 |
| 淘宝 | 购物 | `www.taobao.com` | 核对相似度，必要时改用文字或通用图形 |
| 京东 | 购物 | `www.jd.com` | 核对相似度，必要时改用文字或通用图形 |
| 天猫 | 购物 | `www.tmall.com` | 核对相似度，必要时改用文字或通用图形 |
| 拼多多 | 购物 | `www.pinduoduo.com` | 核对相似度，必要时改用文字或通用图形 |
| 闲鱼 | 购物 | `www.goofish.com` | 核对相似度，必要时改用文字或通用图形 |
| 什么值得买 | 购物 | `www.smzdm.com` | 核对相似度，必要时改用文字或通用图形 |
| Can I use | 开发 | `caniuse.com` | 核对相似度，必要时改用文字或通用图形 |
| 站酷 | 设计 | `www.zcool.com.cn` | 核对相似度，必要时改用文字或通用图形 |
| Canva | 设计 | `www.canva.cn` | 核对相似度，必要时改用文字或通用图形 |
| iconfont | 设计 | `www.iconfont.cn` | 核对相似度，必要时改用文字或通用图形 |
| QQ 邮箱 | 效率 | `mail.qq.com` | 核对相似度，必要时改用文字或通用图形 |
| 飞书 | 效率 | `www.feishu.cn` | 核对相似度，必要时改用文字或通用图形 |
| 语雀 | 效率 | `www.yuque.com` | 核对相似度，必要时改用文字或通用图形 |
| 腾讯文档 | 效率 | `docs.qq.com` | 核对相似度，必要时改用文字或通用图形 |
| 百度网盘 | 效率 | `pan.baidu.com` | 核对相似度，必要时改用文字或通用图形 |
| 36氪 | 资讯 | `36kr.com` | 核对相似度，必要时改用文字或通用图形 |
| IT之家 | 资讯 | `www.ithome.com` | 核对相似度，必要时改用文字或通用图形 |
| 虎嗅 | 资讯 | `www.huxiu.com` | 核对相似度，必要时改用文字或通用图形 |
| 澎湃新闻 | 资讯 | `www.thepaper.cn` | 核对相似度，必要时改用文字或通用图形 |
| The Verge | 资讯 | `www.theverge.com` | 核对相似度，必要时改用文字或通用图形 |
| 高德地图 | 生活 | `www.amap.com` | 核对相似度，必要时改用文字或通用图形 |
| 大众点评 | 生活 | `www.dianping.com` | 核对相似度，必要时改用文字或通用图形 |
| 美团 | 生活 | `www.meituan.com` | 核对相似度，必要时改用文字或通用图形 |
| 携程 | 生活 | `www.ctrip.com` | 核对相似度，必要时改用文字或通用图形 |
| 12306 | 生活 | `www.12306.cn` | 核对相似度，必要时改用文字或通用图形 |
| 微信读书 | 生活 | `weread.qq.com` | 核对相似度，必要时改用文字或通用图形 |
| 扩展管理 | 浏览器 | `chrome://extensions/` | 通用功能入口，保留 |
| 书签管理 | 浏览器 | `chrome://bookmarks/` | 通用功能入口，保留 |
| 历史记录 | 浏览器 | `chrome://history/` | 通用功能入口，保留 |
| 浏览器设置 | 浏览器 | `chrome://settings/` | 通用功能入口，保留 |

## 如何复查

1. 安装锁文件指定的依赖。按 [抽取脚本](../scripts/gen-brand-icons.mjs) 收集网站库、额外域名及搜索配置中的 slug。使用 `simple-icons` 的导出对象逐项比对 `icon.path`、`icon.source`、`icon.guidelines` 与 `icon.license`。
2. 要移除图形时同步检查主图、单色轮廓、搜索、文件夹、组件和自选图标库。检查用户自定义网址能否配上容易产生误导的品牌图形。
3. 在空白配置和旧配置下重新构建并检查四种风格、两个语言版本。检查 ZIP 和网页脚本确实未再内嵌应移除的路径，更新官网、README 和商店宣传图。
