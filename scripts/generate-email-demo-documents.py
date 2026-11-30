"""Build clearly marked, non-operative PDF fixtures for the Email canvas preview."""
from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor

DEST = Path(__file__).resolve().parent.parent / 'public' / 'email-documents'
DEST.mkdir(parents=True, exist_ok=True)
DOCS = [
    ('invoice-2048', 'Summit Building Supply', 'Invoice INV-2048', 'invoice'),
    ('agreement-v3', 'Harbor Point Properties', 'Oakwood Plaza service agreement - v3', 'agreement'),
    ('bid-108', 'Cedar Ridge Construction', 'Oakwood Plaza - Phase two invitation to bid', 'bid'),
    ('plan-c', 'Meridian Architecture', 'Roof detail A-204 - Revision C', 'plan'),
    ('review-notes', 'Meridian Architecture', 'Oakwood Plaza site review notes', 'plan'),
    ('electrical-bid', 'Westhaven Electrical', 'Oakwood Plaza electrical proposal', 'bid'),
    ('statement', 'Summit Building Supply', 'November account statement', 'invoice'),
]
for doc_id, company, title, kind in DOCS:
    c = canvas.Canvas(str(DEST / f'{doc_id}.pdf'), pagesize=(595, 842))
    c.setTitle(title + ' (sample)')
    c.setFillColor(HexColor('#f2f3ed')); c.rect(0, 0, 595, 842, fill=1, stroke=0)
    c.setFillColor(HexColor('#293d3c')); c.setFont('Helvetica-Bold', 23); c.drawString(48, 778, company)
    c.setFont('Helvetica', 10); c.drawString(48, 754, 'Prepared for Northline Build / Oakwood Plaza')
    c.setStrokeColor(HexColor('#b6c1b8')); c.line(48, 728, 547, 728)
    c.setFont('Helvetica', 17); c.drawString(48, 691, title)
    if kind == 'invoice':
        c.setFont('Helvetica', 11); c.drawString(48, 633, 'Amount due / USD')
        c.setFont('Helvetica-Bold', 49); c.drawString(48, 570, '$2,450.00')
        c.setFont('Helvetica', 11); c.drawString(48, 540, 'Due November 16, 2026')
        for y, name, amount in [(460, 'Roofing materials', '$1,800.00'), (422, 'Delivery & accessories', '$650.00')]:
            c.drawString(48, y, name); c.drawRightString(547, y, amount)
        c.line(48, 393, 547, 393); c.setFont('Helvetica-Bold', 12)
        c.drawString(48, 362, 'Total'); c.drawRightString(547, 362, '$2,450.00')
    elif kind == 'plan':
        c.setStrokeColor(HexColor('#51798c')); c.setLineWidth(1)
        c.rect(62, 330, 470, 280)
        for x in [180, 340, 440]: c.line(x, 330, x, 610)
        c.line(62, 470, 532, 470); c.circle(258, 403, 37)
        c.setFont('Helvetica', 11); c.drawString(62, 290, 'Exterior assembly / Parapet connection / Issued for review')
        c.drawString(62, 267, 'Illustrative drawing only - not for construction.')
    else:
        lines = ['Scope and delivery milestones for the Oakwood Plaza development.', '',
                 '01  Scope of services', 'Exterior works, project coordination and site handoff.', '',
                 '02  Schedule and review', 'Version 3 / Updated November 13, 2026' if kind == 'agreement' else 'Bid deadline: November 20, 2026 at 3:00 PM Eastern.', '',
                 '03  Next step', 'Review the exact scope and terms before taking action.']
        c.setFont('Helvetica', 12)
        for i, line in enumerate(lines): c.drawString(48, 625-i*26, line)
        c.line(48, 270, 300, 270); c.setFont('Helvetica', 10); c.drawString(48, 250, 'Sample only - not a contract or signing request')
    c.setStrokeColor(HexColor('#b6c1b8')); c.line(48, 97, 547, 97)
    c.setFont('Helvetica', 10); c.drawString(48, 73, 'ASPIRE DESIGN PREVIEW / ILLUSTRATIVE DOCUMENT / NO LIVE ACTION')
    c.drawRightString(547, 48, '1 / 1'); c.showPage(); c.save()
print(f'Generated {len(DOCS)} sample documents in {DEST}')
