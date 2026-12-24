from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).parent
def load(path):
    return (root / path).read_text(encoding="utf-8")
names = ['i18n.js','model.js','labels.js','regression.js','fit.js','fit-table.js','waterfall.js','plot.js','panel.js','data.js','auto.js','journal.js','output.js']
source = '\n'.join(load(name) for name in names)
page = load('layout.html').replace('/*STYLE*/',load('style.css')).replace('//CODE',source)
assert page.count('</script>') == 1
(root / 'index.html').write_bytes(page.encode('utf-8'))
with ZipFile(root / 'Scientific-Plotting.zip','w', ZIP_DEFLATED) as z:
    z.writestr('index.html',page)
    for readme in ('README.md', 'README.zh-CN.md'):
        if (root / readme).exists():
            z.writestr(readme, load(readme))
    if (root / 'preview.png').exists():
        z.write(root / 'preview.png','preview.png')

