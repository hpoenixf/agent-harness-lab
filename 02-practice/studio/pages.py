"""仅对本练习生成的固定文本层 PDF 作精确核对。"""
from pathlib import Path
import pymupdf as pdf
import hashlib

root = Path('.runs')
root.mkdir(exist_ok=True)
for name, cover in [('old', False), ('new', True)]:
    file = root / (name + '.pdf')
    text = '免费版每次最多导出 5000 条记录。'
    with pdf.open() as doc:
        if cover:
            doc.new_page().insert_text((72, 80), 'Cover')
        for printed in range(1, 5):
            page = doc.new_page()
            page.insert_text((72, 760), 'Printed page ' + str(printed))
            if printed == 4:
                page.insert_text((72, 100), text, fontname='china-s')
        doc.save(file)
    digest = hashlib.sha256(file.read_bytes()).hexdigest()
    with pdf.open(file) as doc:
        needle = text.replace(' ', '')
        hits = [
            (page.number + 1, page.get_text())
            for page in doc
            if needle in page.get_text().replace(' ', '')
        ]
        assert len(hits) == 1 and hits[0][0] == 4 + cover
        assert 'Printed page 4' in hits[0][1]
        print(name, digest[:12], 'physical', hits[0][0], 'printed', 4)
