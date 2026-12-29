"""Rebuild the local reference index from Markdown. No network or extra packages."""
from pathlib import Path
from urllib.parse import urlsplit
import json,re
from collections import Counter
folder=Path(__file__).resolve().parent
docs=folder.parent
sources=sorted(folder.glob('*.md'))+sorted(docs.glob('*.md'))+[docs.parent/'NOTICE.md']
links={}
pattern=re.compile(r'\[([^\[\]]+)\]\((https?://[^)\s]+)\)')
for file in sources:
    if file==folder/'README.md':continue
    heading=file.stem
    topic=file.read_text().splitlines()[0].lstrip("# ")
    for line_no,line in enumerate(file.read_text().splitlines(),1):
        if line.startswith('#'):heading=line.lstrip('# ').strip()
        for title,url in pattern.findall(line):
            if 'BuilderX-Club/PlayX-Anything' in url:continue
            domain=urlsplit(url).hostname or ''
            kind='GitHub' if domain=='github.com' else '视频' if 'youtube' in domain else '社区' if 'reddit' in domain or domain=='x.com' else '文章与文档'
            rev=re.search(r'/(?:blob|tree)/([a-f0-9]{40})/',url)
            record=links.setdefault(url,dict(title=title.strip('*'),url=url,kind=kind,revision=rev[1] if rev else None,notes=[]))
            record['notes'].append(dict(source=file.relative_to(docs.parent).as_posix(),line=line_no,topic=topic,section=heading,context=pattern.sub(r'\1',line).strip(' |-')))
(folder/'sources.json').write_text(json.dumps(list(links.values()),ensure_ascii=False,indent=2)+'\n')
out=['# PlayX 研发参考库','','[打开本地搜索页](index.html)','',f'共 {len(links)} 条去重来源。按项目名、问题或关键词在本页搜索。完整的本地笔记上下文、文件位置和已有的提交号见 [sources.json](sources.json)。','',
'[Game-Anything 24 项玩法覆盖核对](game-anything-coverage.md) · [轮滑交错与交接](relay-motion.md) · [视频](relay-comparison.mp4)','','专题：[握持、交接与支撑脚](prop-contact.md) · [四格实机](contact-review.mp4) · [自然摆臂](walk-cycle.md) · [前后回放](walk-comparison.mp4)','',
'历史条目从项目文档汇总，未逐条重新核验。链接收录不代表引入依赖或验证结论。点击「笔记」查看原先的适用条件和判断。','',
'## 后续维护','',
'先搜已有方法和开源实现。新专题在本目录另建 Markdown，记录实际查阅日期、问题、来源、关键方法、采用情况、许可或适配限制、验证和未决项。视频写时间点，讨论写到具体帖子。只读过摘要的资料要标明。采用标准 Markdown 链接，尽量固定提交号。文档写完后从仓库根目录运行 `python3 docs/references/index.py`，原始笔记不被覆盖。不要直接编辑派生索引。','']
for kind in ['GitHub','文章与文档','视频','社区']:
    items=[r for r in links.values() if r['kind']==kind]
    out.extend([f'## {kind} · {len(items)}',''])
    for r in sorted(items,key=lambda a:a['url'].lower()):
        n=r['notes'][0]
        source=n['source']
        loc=Path(source).name if source.startswith('docs/references/') else '../'+Path(source).name if source.startswith('docs/') else '../../'+source
        target='/'.join(urlsplit(r['url']).path.split('/')[1:3]) if kind=='GitHub' else urlsplit(r['url']).hostname
        out.append(f"- [{r['title']}]({r['url']}) · {target} · [笔记]({loc}) · {n['section']}")
    out.append('')
(folder/'README.md').write_text('\n'.join(out))
print(len(links),Counter(r['kind'] for r in links.values()))
template=(folder/'search.template').read_text()
data=json.dumps(list(links.values()),ensure_ascii=False).replace('<','\\u003c')
(folder/'index.html').write_text(template.replace('/*DATA*/',data))
