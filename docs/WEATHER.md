# 栖点天气与离线地名库

2026-12-20。扩展和网页版共用同一套实现。默认方案无需账号或付费密钥。[切换前的国内实测](weather-20261220.md)只代表当时的上海联通线路和同期气象样本。

## 数据如何到达界面

| 用户操作 | 数据和请求 | 展示及边界 |
| --- | --- | --- |
| 打开天气卡片、详情或待机页 | [MET Norway Locationforecast compact](https://api.met.no/weatherapi/locationforecast/2.0/documentation)，经纬度至多四位小数。主动定位的设备坐标先保留一位小数 | 当前小时的模型估计、逐小时预报、含今天的七天范围。当天通常只有剩余时段，后期可能每六小时一个样本。日范围取返回样本的极值，降水按预报区间的起始日期汇总 |
| 搜索或收藏城市 | [GeoNames 地名库](https://www.geonames.org/export/)随包分发，首次搜索加载本地索引。网页版第一次使用需能加载本站静态文件 | 支持中文、拼音与英文。保留旧版城市和星标的坐标。城市库有覆盖和译名差异，支持使用定位 |
| 打开过去七天 | 按本机站点表匹配 50 公里内最近的候选站，向 [Meteostat 小时文件服务](https://meteostat.net/docs/data/timeseries/hourly)发送站号和 UTC 年份。跨年时可能读取两个文件 | 仅取温度来源为 METAR 的小时值，剔除模型补值、未来日期和今天。按目标城市当地日期统计最低、最高和观测次数。站点记录有延迟，地点与市中心有差异 |
| 历史某日缺测 | 如果该设备此前查看过这座城市，使用本机保存的当时预报范围 | 明示「本机预报」。缺少两种来源时展示「暂无记录」。本机预报按城市保留当天和前七天，下一次记录时清理更早日期 |

[预报转换](../src/lib/metNorway.ts)使用本地经纬度时区查询和 SunCalc 计算日出日落。新疆统一采用北京时间。极地无日出或日落时留空。默认服务没有全球 AQI、体感温度和紫外线字段，界面隐藏这些项目。降水量单位为毫米。风速随摄氏与华氏设置切换 km/h 或 mph。

[站点读取](../src/lib/observations.ts)按 CSV 表头定位字段，使用浏览器 DecompressionStream 解压。站点表中的距离按目录坐标估算。站号可以反映大致位置。气温按已收到的观测汇总，一天的观测次数可能少于 24 次。预报和历史缓存存放在浏览器本地，不进入备份或同步。用户选择的城市仍遵循原有同步设置。

## 使用限制和发布

- [MET Norway 的商业使用说明](https://api.met.no/doc/FAQ)和[服务条款](https://api.met.no/doc/TermsOfService)允许低流量客户端发起标明来源的简单跨域请求。保留浏览器自动发送的 Origin，发布页和商店提供可联系的支持入口。单个应用所有用户合计应低于每秒 20 次请求。公开推广前估算高峰，接近限制时联系服务方并部署有缓存、含应用标识与联系方式的代理。现有单机缓存无法保证全体用户合计的请求上限。
- [Meteostat 的时间序列](https://meteostat.net/docs/data/timeseries)免密钥。遵守[数据许可](https://meteostat.net/docs/license)和[服务条款](https://meteostat.net/docs/terms)，保留 Meteostat 和原始 METAR 来源。服务可中断。目录筛选、温标转换和按日聚合均为本地处理。
- [GeoNames](https://www.geonames.org/export/)允许商业使用并要求署名。随包提供[数据与软件许可](../src/public/credits.txt)。保留城市选择、天气面板和历史面板的署名、许可链接和转换说明。发布时复核来源、官网、隐私政策和商店数据声明。
- [和风天气实时空气质量](https://dev.qweather.com/docs/api/air-quality/air-current/)是未启用的候选。按[许可问答](https://dev.qweather.com/help/)和[计费表](https://dev.qweather.com/docs/finance/pricing/)，天气和基础服务共享每月 5 万次免费额度，超额会计费。后续若启用，要在服务端保护凭证，限制总月用量，明确指数标准并保留要求的署名。当前未申请账号、调用接口或订阅套餐。

## 更新随包索引

正常开发和打包直接读取仓库中的 TSV。仅刷新地名和站点快照时需要执行以下操作。使用 Python 3.9 或以上版本，保留原始输入在工作区外。数据来源的后续更新可能改变条数。

```sh
work=$(mktemp -d)
python3 -m venv "$work/env"
"$work/env/bin/pip" install opencc-python-reimplemented==0.1.7 pypinyin==0.55.0
for file in cities15000.zip CN.zip admin1CodesASCII.txt; do
  curl -fsSL "https://download.geonames.org/export/dump/$file" -o "$work/$file"
done
curl -fsSL https://data.meteostat.net/stations.db -o "$work/stations.db"
"$work/env/bin/python" scripts/build-cities.py "$work"
"$work/env/bin/python" scripts/build-stations.py "$work/stations.db"
wc -l src/data/cities.tsv src/data/metar.tsv
```

本次导出 36,962 条地名和 4,748 个站点。城市表按人口等信息排序，保留国内区县并择取常用简体名。站点表按最新 METAR 气温记录日期向前 45 天筛选，要求完整率至少 40%。抽查同名地区、直辖市、县级行政区与英文城市。两张表均延迟加载。

## 验证

1. 运行 `npm run release:chrome`。新数据源测试覆盖温标、跨日、来源筛选、缓存、离线搜索、跨标签页合并请求及城市切换。自动化测试使用模拟响应。
2. 解压发布 ZIP 并在隔离的 Chromium 配置中加载。检查扩展页的网络请求，首次预报只发送坐标。搜索拼音和切换详情不触发新天气请求。切换城市后检查温度与当地日出日落。
3. 打开过去七天，核对站点编号、日期与观测次数。断网或无站时核对本机预报标记和缺省状态。再切回未来七天，刷新验证缓存。
4. 切换网关或关闭天气时，按[构建开关](API-COSTS.md)重建并重新检查。生产环境不可把密钥写入扩展、前端环境变量或 URL。
