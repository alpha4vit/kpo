cat << 'EOF' > ~/md2gost.py
import sys
from docx import Document
from docx.shared import Pt, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH

md_file = sys.argv[1]
docx_file = sys.argv[2]

doc = Document()
style = doc.styles['Normal']
style.font.name = 'Times New Roman'
style.font.size = Pt(14)

with open(md_file, 'r', encoding='utf-8') as f:
    lines = f.readlines()

for line in lines:
    text = line.strip()
    if not text:
        continue
    p = doc.add_paragraph()
    p.paragraph_format.line_spacing = 1.5
    p.paragraph_format.space_after = Pt(0)
    p.paragraph_format.space_before = Pt(0)

    if text.startswith('#'):
        clean = text.lstrip('#').strip()
        p.alignment = WD_ALIGN_PARAGRAPH.LEFT
        p.paragraph_format.first_line_indent = Cm(1.25)
        p.paragraph_format.space_before = Pt(12)
        p.paragraph_format.space_after = Pt(6)
        run = p.add_run(clean)
        run.bold = True
    elif text.startswith('Рисунок ') or text.startswith('[МЕСТО ДЛЯ СКРИНШОТА'):
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.first_line_indent = Cm(0)
        p.paragraph_format.space_before = Pt(6)
        p.paragraph_format.space_after = Pt(6)
        run = p.add_run(text)
    else:
        clean = text.lstrip('-*• ').replace('**', '').replace('`', '')
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        p.paragraph_format.first_line_indent = Cm(1.25)
        run = p.add_run(clean)

doc.save(docx_file)
print(f"Готово: {docx_file}")
EOF

