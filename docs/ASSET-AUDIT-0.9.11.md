# 栖点 Perch v0.9.11 第三方素材核验

2026-12-24 · [合并版本 0f2af2e](https://github.com/dingxiaopi/perch-tab/commit/0f2af2ed8f42ba8baa84c99ba62d7977ad4fac0f) · [逐项图标清单](ICON-SOURCES-0.9.11.md)

**建议先调整再送审。** 最高优先级是有明确限制的品牌标志、随包署名和第三方榜单。可保留网站导航、搜索和壁纸功能，通过调整图形、来源和展示方式降低风险。这里的优先级是针对当前实现的发布建议。没有查到许可不等于已经认定侵权，Google 也未就此版本给出审核意见。

核验覆盖候选 ZIP、官网源文件及商店材料，依据公开条款、仓库内容和负责人说明。未收到品牌方、图库或平台的单独授权文件。未核查未公开合同，未代签协议或发出授权申请。不同地区的商标指示性使用、数据库权利等具体法律判断须结合实际使用方式。

## 一、首发怎么改

| 优先级 | 项目 | 建议及验收方式 |
| --- | --- | --- |
| 送审前 | 豆瓣、Cloudflare 等有明确限制的标志 | 没有相应书面许可时，保留名称、链接和搜索功能，移除对应标志。避免切换样式、设置自定义链接或回退图标时重新出现。 |
| 送审前 | 重绘、换色和套用视觉效果 | 优先检查默认中英文桌面与对外图片中的 ChatGPT、GitHub、Figma、YouTube 等。能按品牌规则使用的保留合规版本，其他用文字或通用图形。同步更新已上线网页版、预览图和商店截图。 |
| 送审前 | 拼音字表 | 补上 pinyin-pro 版权和完整 MIT 声明，保留生成版本，在构建预检中检查。 |
| 送审前 | 第三方 GitHub 趋势快照、中文热榜 | 暂无充分依据的项目建议改成打开对应官方榜单。保留用户已有配置及数据，避免后台继续自动抓取。需要内嵌展示的，先落实来源、展示、缓存和商业使用范围。 |
| 送审前 | 在线风景图 | 12 张均已匹配免费作品页，可继续作为背景使用。保存来源清单，新增图片时按同一标准核对，避免将图片单独打包出售。 |
| 发布前归档 | 自有视觉、气象署名、其他接口 | 记录小鸟图标和山谷插画的生成来源。让用户能找到天气数据提供方及许可链接。对仍未查明的外部接口保留停用选项。 |

## 二、品牌图形和宣传图

[Chrome 商店知识产权政策](https://developer.chrome.com/docs/webstore/program-policies/impersonation-and-intellectual-property)要求避免侵权和虚假背书。本次检查了扩展本体和对外展示。图标库的许可、品牌标志的使用方式、宣传材料的使用场景，需要各自核对。

已全量比对代码和包内矢量。针对有单独许可字段、出现在默认界面或有具体使用限制的品牌进一步核对官方条款。[Simple Icons 13.21.0 免责声明](https://github.com/simple-icons/simple-icons/blob/13.21.0/DISCLAIMER.md)明确提醒，项目的 CC0 不代表所有单独标志均适用 CC0。59 条路径全数进入 ZIP。90 个内置入口中，35 个默认用随包路径，55 个有本地绘制的主图，其中 10 个还带对应品牌路径。详见[入口与来源映射](ICON-SOURCES-0.9.11.md)。

| 品牌及依据 | 当前情况 | 调整建议 |
| --- | --- | --- |
| [豆瓣法律声明](https://www.douban.com/about/legal#info_data) | 图标库对该条目标注单独条款。豆瓣要求受保护标识的商业及非商业使用取得书面同意。[网站库](../src/data/sites.ts#L173)、[微光样式](../src/data/perchMarks.ts#L141)和[站内搜索](../src/lib/search.ts#L104)均需检查。 | 无相应许可时移除矢量与品牌样式，搜索入口用普通文字，不提取豆瓣内容。 |
| [Cloudflare 商标规则](https://www.cloudflare.com/trademark/) | 网站库包含其标志。[微光](../src/data/perchMarks.ts#L310)用橙色渐变。品牌方允许按规则用文字指称，标志通常要求书面许可，指定网站徽章有独立用途。 | 导航快捷方式不属于指定托管徽章场景。未获许可时保留文字和网址。使用 Cloudflare 托管官网与展示其商标是两件事。 |
| [OpenAI 品牌规范](https://openai.com/brand/) | [ChatGPT](../src/data/sites.ts#L75)引用 openai 路径，套用青绿色底和阴影。规范限制旧版标志、未经批准的配色和效果。 | 核实当前产品标志的版本、颜色、留白和使用场景。不能确认就用名称或通用对话图形。 |
| [GitHub 标志规范](https://brand.github.com/foundations/logo) | 明确允许符合条件的链接用途，也明确限制附加阴影、渐变等。当前[渲染器](../src/lib/perchIcons.ts#L29)对微光标志统一叠加偏移底影。搜索和趋势组件也用同一路径。 | 保留指向 GitHub 的链接。图标按指定版本、颜色、留白和用途展示，略去阴影和滤镜。 |
| [Figma](https://www.figma.com/using-the-figma-brand/) · [Google](https://about.google/brand-resource-center/guidance/) · [YouTube](https://brand.youtube/) | Figma 限制修改标志。微光有另绘的 Figma、YouTube、Gmail、Google Drive 和 Gemini。Google 产品图标需按具体场景核验。 | 避免用描摹和换色解决许可问题。无适用授权时用通用设计、视频、邮件和网盘图形。 |
| [Apple](https://www.apple.com/legal/intellectual-property/guidelinesfor3rdparties.html) · [LinkedIn](https://brand.linkedin.com/policies) · [Spotify](https://developer.spotify.com/documentation/design) | 有 Apple Music、LinkedIn、Spotify 的本地品牌路径。候选包未见 App Store 下载图标目录或 iTunes 图标下载地址。 | 不把平台合作伙伴的许可推及所有入口。其余未单独确认的图形也不标为已授权。 |

尤其要检查[网址编辑器](../src/components/overlays/SiteEditor.tsx)、[桌面图标](../src/components/shell/SiteIcon.tsx)、[图标解析](../src/lib/icons.ts)和[生成脚本](../scripts/gen-brand-icons.mjs)。移除路径后如自动取 favicon，标志可能再次出现。网页版还存在向 Google 图标服务查询的逻辑。建议未核实的内置项直接使用文字或通用图形，限制给任意无关网址配上特定品牌标志。

### 商店和官网

- 负责人确认[栖点小鸟图标](../src/public/icon.svg)和[山谷插画](../site/images/dawn.webp)由 AI 生成。山谷图用于[官网背景](../site/style.css#L81)、[小宣传图与横幅](../scripts/store-assets.mjs#L172)，与下文在线壁纸分开。暂可保留。建议私下留存生成工具、当时适用的商用条款、原始输出和有权使用的参考输入。生成工具和许可范围未独立核实。
- 查看中英文共 10 张商店截图、图标、小宣传图、横幅及官网 7 张图片。商店两种语言的 01 首页、03 工作、04 搜索有清晰品牌图形，02 组件库有虚化桌面，05 极简未见明显第三方标志。官网重点重拍 home.webp、work.webp 和 search.webp。检查 README 引用的截图。尽量采用实际可配置的通用图标桌面，保持截图与最终产品一致。
- 商店的[模拟热榜和演示数据](../scripts/store-assets.mjs#L44)由脚本提供。官网首页演示仍展示热榜内容，建议与扩展首次授权前状态对齐。检查包内资源未发现独立的第三方字体、音视频或图库照片文件。[环境音](../src/widgets/ambient/player.ts)使用本地 Web Audio，[一言](../src/lib/quotes.ts)为标明作者的古诗词及源码标注的原创英文短句。未逐句审查文学出处或进行商标近似检索。

## 三、12 张 Unsplash 预设壁纸

**12 / 12 已核对到免费作品页，建议按当前背景用途保留。** 从[预设表](../src/data/wallpapers.ts#L172)取出全部 ID，比对官方作品页主图链接中的 `photo-…` 路径和 ZIP 中的字符串，同时检查作者、发布日期与许可标签。表中摄影师名链接到作品页，署名按该页显示，日期为作品页发布日期。匹配依据是完整图片 ID，画面相似、元数据署名或其他网站的转载说明都不足以单独确认。

| 界面名称 | 作者及作品页 | 发布日期 | CDN 图片 ID |
| --- | --- | --- | --- |
| 云海群山 | [Sam Ferrara](https://unsplash.com/photos/aerial-photo-of-foggy-mountains-1527pjeb6jg) | 2017-10-02 | `1506905925346-21bda4d32df4` |
| 雾中山谷 | [v2osk](https://unsplash.com/photos/foggy-mountain-summit-1Z2niiBPg5A) | 2016-08-01 | `1470071459604-3b5ec3a7fe05` |
| 湖光山色 | [Pietro De Grandi](https://unsplash.com/photos/three-brown-wooden-boat-on-blue-lake-water-taken-at-daytime-T7K4aEPoGGk) | 2017-08-03 | `1501785888041-af3ef285b470` |
| 雪山星空 | [Benjamin Voros](https://unsplash.com/photos/snow-mountain-under-stars-phIFdC6lA4E) | 2018-02-26 | `1519681393784-d120267933ba` |
| 晨光 | [Urban Vintage](https://unsplash.com/photos/landscape-photography-of-mountain-hit-by-sun-rays-78A265wPiO4) | 2016-07-25 | `1469474968028-56623f02e42e` |
| 森林 | [Lukasz Szmigiel](https://unsplash.com/photos/forest-trees-jFCViYFYcus) | 2015-09-11 | `1441974231531-c6227db76b6e` |
| 海滩 | [Sean Oulashin](https://unsplash.com/photos/seashore-during-golden-hour-KMn4VEeEPR8) | 2017-10-09 | `1507525428034-b723cf961d3e` |
| 山峦 | [Kalen Emsley](https://unsplash.com/photos/snow-capped-mountains-with-valley-and-forest-Bkci_8qcdvQ) | 2016-06-01 | `1464822759023-fed622ff2c3b` |
| 绿野 | [Robert Lukeman](https://unsplash.com/photos/green-grass-field-during-sunset-_RBcxo9AU-U) | 2016-08-26 | `1472214103451-9374bd1c798e` |
| 落日 | [Quino Al](https://unsplash.com/photos/waves-of-body-of-water-splashing-on-sand-mBQIfKlvowM) | 2016-10-08 | `1475924156734-496f6cac6ec1` |
| 瀑布 | [Blake Verdoorn](https://unsplash.com/photos/gray-concrete-bridge-and-waterfalls-during-daytime-cssvEZacHvQ) | 2015-05-31 | `1433086966358-54859d0ed716` |
| 静湖 | [garrett parker](https://unsplash.com/photos/mountain-reflection-on-body-of-water-DlkF4-dbCOU) | 2017-04-26 | `1493246507139-91e8fad9978e` |

[Unsplash 免费许可](https://unsplash.com/license)允许包括商业用途在内的使用，通常无需强制署名。不得将未经实质修改的图片直接出售或汇编成类似、竞争性图片服务。栖点当前使用固定图片地址作为桌面背景和缩略图，未发现调用 Unsplash 搜索 API。建议在壁纸详情加入摄影师和原作链接，保存来源表。配置中「落日」等为产品自定义名称，并非原作题名。

[服务条款](https://unsplash.com/terms)与照片的版权许可范围不同。建议经许可渠道取得适配尺寸的文件并保留来源，避免依赖第三方 CDN 长期可用性。若将来改用 [Unsplash API](https://help.unsplash.com/en/articles/2511245-unsplash-api-guidelines)，需另查署名、直链、下载事件和壁纸类应用限制。不得由照片许可推定取得肖像、商标、场地等额外许可。本次未核查逐张模特或场地产权放行文件。

## 四、榜单、数据与第三方服务

### GitHub 趋势与 GitHub 新星

- [独立趋势组件](../src/lib/trending.ts#L40)从第三方仓库读取每日、每周、每月快照，保留名称、描述、语言、星标和新增星标，缓存一小时。[详情页](../src/widgets/panels/TrendingPanel.tsx#L124)有来源入口。核验时[上游提交](https://github.com/chenrongjian/github-trending-data/tree/1cabc8e71b86c91598cbae8566405a6b5a09d889)的根目录无 LICENSE，GitHub 仓库元数据的 license 字段为空，README 和 package.json 说明抓取与读取方式，未找到面向本产品的缓存、展示、再分发条款。
- [公开仓库与许可](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository)及[GitHub 数据使用规则](https://docs.github.com/en/site-policy/acceptable-use-policies/github-acceptable-use-policies)需要分别考虑。没有许可证不直接决定单个事实数字的权利归属。现有证据不足以覆盖抓取后的整榜与仓库简介复用。首版建议仅提供 [GitHub Trending](https://github.com/trending) 入口。若保留快照，应核对上游及原始内容的展示、缓存、商业使用和更新条件。
- [热榜中的 GitHub 新星](../src/lib/hot.ts#L96)使用 GitHub 官方仓库搜索，只展示近期创建仓库的名称、链接和累计星标。可单独保留并遵守[官方条款](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service)，不要把累计星标宣传为周期增量。[Hacker News](https://hn.algolia.com/api) 使用 Algolia 的公开接口展示标题、链接、分数。接口文档可确认读取方法，尚未确认整榜商业转载范围，保留原文入口与来源，未能确认时采用外链。

### 中文热榜

[UAPI 用户协议](https://uapis.cn/docs/getting-started/privacy-policy)允许将接口集成进应用，并要求合理标明来源。禁止未经许可转售接口。平台强调原始内容权利归属另行判断。Chrome 的主机访问授权只控制网络访问，不能代替平台对榜单内容的许可。

[来源清单和请求逻辑](../src/lib/hot.ts#L36)包含 10 个经 UAPI 读取的可选来源。[默认配置](../src/store/data.ts#L246)中文预选微博、知乎、百度、今日头条、哔哩哔哩、抖音、掘金、少数派，另有澎湃新闻、V2EX。扩展首次连接需要同意，网站版行为需独立检查。程序提取标题、目标网址和热度数值，按[通用缓存策略](../src/lib/feed.ts#L17)复用数据。详情页已有 [UAPI 入口](../src/widgets/panels/HotPanel.tsx#L204)。

本次没有取得这 10 家逐一允许外部产品复现榜单排序、标题与热度并缓存的证明。[百度热搜规则](https://top.baidu.com/board?page=rule&tab=homepage)介绍指数生成，不能由此推定开放转载。建议首版将缺少依据的来源改为直达官网，或先取得可核对的授权范围再内嵌。若保留，经授权的卡片和详情同时展示原平台及数据服务方，点标题到原文，提供下线与缓存清理方式。不要移除用户已保存的稍后读项目。

### 其他数据

| 来源 | 证据与建议 |
| --- | --- |
| [MET Norway](https://api.met.no/doc/TermsOfService) | [天气详情](../src/widgets/panels/WeatherPanel.tsx#L205)与[许可文件](../src/public/credits.txt)列出来源、CC BY 4.0 和处理方式。保留。检查正式扩展发出的 Origin 能否识别及联系到开发者，流量按全部安装合计规划，接近每秒 20 次前安排缓存或与提供方协商。 |
| [GeoNames](https://www.geonames.org/export/) | 城市搜索及许可文件已有来源和加工说明。保留链接和署名。 |
| [Meteostat 许可](https://meteostat.net/docs/license)和[提供方表](https://meteostat.net/docs/providers) | [读取逻辑](../src/lib/observations.ts#L39)仅采用 temp_source 为 metar 的温度，提供方表将其列作 METAR。[历史天气](../src/widgets/panels/WeatherPanel.tsx#L357)已有 Meteostat、METAR、站号和 CC BY 4.0。建议在总署名中加提供方表链接，区分站点元数据和逐小时数据。 |
| [Frankfurter](https://frankfurter.dev/license/) | [当前汇率请求](../src/widgets/fx/data.ts#L106)使用 v1。接口允许免费使用，实际数据仍须看供应方条款。保留来源和日期，不暗示官方汇率背书。若改用单一供应方须单独复核。 |
| 网站图标与用户输入 | 扩展按需读取 Chrome 本机图标，网页还使用 Google 图标服务。未核实该网页端点作为商业图标库的独立许可，建议无明确许可时回退到文字。用户自己输入的 RSS、壁纸、图标及 JSON 不在本次内置素材许可范围，不将其用于公共演示。 |

## 五、软件许可与补证

[构建脚本](../scripts/credits.mjs)和[随包声明](../src/public/credits.txt)包含 React、React DOM、Scheduler、Lucide 与 Feather、Zustand、Motion 系列、Simple Icons、Tailwind CSS、SunCalc、uqr 等声明。**另发现拼音数据生成依赖遗漏。** [生成脚本](../scripts/gen-pinyin.mjs)通过临时安装调用 pinyin-pro，[生成表](../src/data/pinyin.ts)注释注明来源，但 ZIP 的 credits.txt 没有其版权行及许可。

用 npm 的 [pinyin-pro 3.29.5](https://www.npmjs.com/package/pinyin-pro/v/3.29.5) 在临时目录重建，6,763 个输入汉字、410 组音节，重建对象和仓库字表完全相同，410 组内容均在 ZIP 中找到。版本是本次能复现的版本，未确定历史首次生成版本。建议固定该版本，在扩展和网页随附其包内完整 [MIT 声明](https://github.com/zh-lx/pinyin-pro/blob/main/LICENSE)，注明制表方式。此举保留来源，不对单个读音作版权判断。

## 六、改动后验收

1. 对品牌标志建立允许使用的场景清单，记录依据、许可期限和原始文件版本。重点确认是否能改色、作链接、印在推广截图，以及是否能与任意网址配对。
2. 对榜单记录提供方、原平台、允许的字段、展示渠道、缓存时限和商业使用范围。无依据时测试替代链接、旧配置升级及离线状态。保留用户设置，停止未采用的来源继续请求。
3. 补齐声明后重新运行扩展测试和发布检查，按实际界面重拍素材。核对官网、网页版、ZIP、商店描述、隐私页和权限理由，记录新包摘要。旧包不因本报告自动改变。

本次仅核验和记录。候选包 `perch-tab-0.9.11-chrome.zip` 的 SHA-256 为 `e44817b6b7b9d85e8ece3bf78d1bcedd7d8f5e095c57d63addc8beed1edcf1d4`。未修改功能、重新打包、变更线上站点或操作商店后台。
