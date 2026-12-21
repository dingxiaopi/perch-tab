"""Build the bundled offline index. See docs/WEATHER.md for inputs and licensing."""
import re
import sys
from pathlib import Path
from zipfile import ZipFile

from opencc import OpenCC
from pypinyin import lazy_pinyin

source = Path(sys.argv[1])
simplify = OpenCC('t2s')
provinces = dict(zip('01 02 03 04 05 06 07 08 09 10 11 12 13 14 15 16 18 19 20 21 22 23 24 25 26 28 29 30 31 32 33'.split(),
                     '安徽 浙江 江西 江苏 吉林 青海 福建 黑龙江 河南 河北 湖南 湖北 新疆 西藏 甘肃 广西 贵州 辽宁 内蒙古 宁夏 北京 上海 山西 山东 陕西 天津 云南 广东 海南 四川 重庆'.split()))
regions = {p[0]: p[2] for p in (line.split('\t') for line in
           (source/'admin1CodesASCII.txt').read_text().splitlines())}
names = {'5128581':'纽约', '1850147':'东京', '1795565':'深圳', '1815286':'成都', '1798524':'浦东新区',
         '1819729':'香港','1821274':'澳门','1668341':'台北','5391959':'旧金山','5368361':'洛杉矶',
         '2147714':'悉尼', '1880252':'新加坡', '1835848':'首尔', '1816670':'北京'}
def chinese(x):
    if x[0] in names:
        return names[x[0]]
    options = [simplify.convert(n) for n in x[3].split(',') if re.fullmatch('[一-龥·]{2,18}',n)]
    if not options:
        return ''
    if x[8]=='CN':
        admin = x[7]=='ADM3'
        target = re.sub(r'[^a-z]', '', x[2].lower())
        def score(n):
            base = n[:-1] if n.endswith(('市','区','县')) and len(n)>2 else n
            py = ''.join(lazy_pinyin(base))
            return (py==target, target.startswith(py),n.endswith(('市','区','县')) if admin else n+'市' in options, -len(n))
        return max(options, key=score)
    return options[0]

def records(zipname):
    with ZipFile(source/(zipname+'.zip')) as data:
        for line in data.open(zipname+'.txt'):
            yield line.decode().rstrip('\n').split('\t')

rows = []
for table in ('cities15000','CN'):
    for x in records(table):
        if table=='CN' and x[7] not in ('ADM3','ADM2','PPLA2','PPLA'):
            continue
        cn = x[8]=='CN'
        name = chinese(x)
        if cn and x[7]=='ADM2':
            name = name.removesuffix('市')
        if cn and name and x[7] != 'ADM3':
            name = name.removesuffix('市') if len(name)>2 else name
        region = provinces.get(x[10],'') if cn else regions.get(x[8]+'.'+x[10],x[10])
        english = 'Urumqi' if name=='乌鲁木齐' else (x[2] or x[1])
        if not english or not x[8]:
            continue
        rank = (not x[7].startswith('ADM'),int(x[14]),x[7]=='PPLC')
        rows.append((rank, [english,name,region,x[8],str(round(float(x[4]),4)),str(round(float(x[5]),4))]))

# Prefer populated places over administrative centres at the same location.
seen = set()
with (Path(__file__).resolve().parents[1]/'src/data/cities.tsv').open('w',encoding='utf8') as f:
    for _,row in sorted(rows,reverse=True):
        key = ((row[1] or row[0]).removesuffix('市'),row[2],row[3])
        if key in seen:
            continue
        seen.add(key)
        f.write('\t'.join(row)+'\n')
print(len(seen),'cities')
