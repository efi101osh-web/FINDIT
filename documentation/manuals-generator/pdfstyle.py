"""Look and layout of the study manuals: fonts, colours, text styles, the page template and small drawing helpers.

Design: white pages, charcoal text, deep indigo used sparingly for headings and rules, light grey for code and table headers.
"""
import os
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_LEFT, TA_CENTER
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (BaseDocTemplate, PageTemplate, Frame, Paragraph, Spacer, Table, TableStyle,
                                PageBreak, KeepTogether, NextPageTemplate, LongTable, CondPageBreak)
from reportlab.platypus.tableofcontents import TableOfContents
from reportlab.graphics.shapes import Drawing, Rect, String, Line, Polygon, Group

# ---- colours ------------------------------------------------------------------------------------
INDIGO = colors.HexColor('#27346A')
CHARCOAL = colors.HexColor('#242832')
LIGHT = colors.HexColor('#F2F4F7')
MUTED = colors.HexColor('#6B7280')
RULE = colors.HexColor('#D5D9E0')
WHITE = colors.white
SOFT_INDIGO = colors.HexColor('#E8EAF4')

# ---- fonts --------------------------------------------------------------------------------------
LIB = '/usr/share/fonts/truetype/liberation/'
DJV = '/usr/share/fonts/truetype/dejavu/'
pdfmetrics.registerFont(TTFont('Body', LIB + 'LiberationSans-Regular.ttf'))
pdfmetrics.registerFont(TTFont('Body-Bold', LIB + 'LiberationSans-Bold.ttf'))
pdfmetrics.registerFont(TTFont('Body-Italic', LIB + 'LiberationSans-Italic.ttf'))
pdfmetrics.registerFont(TTFont('Body-BoldItalic', LIB + 'LiberationSans-BoldItalic.ttf'))
pdfmetrics.registerFont(TTFont('Mono', DJV + 'DejaVuSansMono.ttf'))
pdfmetrics.registerFont(TTFont('Mono-Bold', DJV + 'DejaVuSansMono-Bold.ttf'))
pdfmetrics.registerFontFamily('Body', normal='Body', bold='Body-Bold', italic='Body-Italic', boldItalic='Body-BoldItalic')
pdfmetrics.registerFontFamily('Mono', normal='Mono', bold='Mono-Bold', italic='Mono', boldItalic='Mono-Bold')

# ---- page geometry ------------------------------------------------------------------------------
PAGE_W, PAGE_H = A4
MARGIN_X = 48
MARGIN_TOP = 64
MARGIN_BOTTOM = 56
CONTENT_W = PAGE_W - 2 * MARGIN_X


def S(name, **kw):
    """Make a paragraph style with the document's defaults."""
    base = dict(fontName='Body', fontSize=10, leading=14.2, textColor=CHARCOAL, alignment=TA_LEFT, spaceAfter=5)
    base.update(kw)
    return ParagraphStyle(name, **base)


STYLES = {
    'body': S('body'),
    'bodytight': S('bodytight', spaceAfter=2),
    'small': S('small', fontSize=8.6, leading=11.6, spaceAfter=3),
    'muted': S('muted', fontSize=8.6, leading=11.6, textColor=MUTED),
    'h1': S('h1', fontName='Body-Bold', fontSize=19, leading=23, textColor=INDIGO, spaceBefore=4, spaceAfter=10),
    'h2': S('h2', fontName='Body-Bold', fontSize=14, leading=18, textColor=INDIGO, spaceBefore=12, spaceAfter=6),
    'h3': S('h3', fontName='Body-Bold', fontSize=11.5, leading=15, textColor=CHARCOAL, spaceBefore=9, spaceAfter=4),
    'h4': S('h4', fontName='Body-Bold', fontSize=10, leading=13.5, textColor=INDIGO, spaceBefore=6, spaceAfter=3),
    'bullet': S('bullet', leftIndent=14, bulletIndent=3, spaceAfter=3),
    'cell': S('cell', fontSize=8.4, leading=10.8, spaceAfter=0),
    'cellb': S('cellb', fontName='Body-Bold', fontSize=8.4, leading=10.8, spaceAfter=0, textColor=INDIGO),
    'cellh': S('cellh', fontName='Body-Bold', fontSize=8.2, leading=10.4, spaceAfter=0, textColor=INDIGO),
    'expl': S('expl', fontSize=7.9, leading=10.1, spaceAfter=0),
    'code': S('code', fontName='Mono', fontSize=7.0, leading=9.0, spaceAfter=0, textColor=CHARCOAL),
    'codeblock': S('codeblock', fontName='Mono', fontSize=7.4, leading=9.6, spaceAfter=0, textColor=CHARCOAL),
    'q': S('q', fontName='Body-Bold', fontSize=10, leading=13.5, textColor=CHARCOAL, spaceBefore=7, spaceAfter=2, leftIndent=0),
    'a': S('a', fontSize=9.6, leading=13.4, leftIndent=12, spaceAfter=4),
    'toc1': S('toc1', fontName='Body-Bold', fontSize=10, leading=13, leftIndent=0, spaceBefore=4, spaceAfter=0),
    'toc2': S('toc2', fontSize=8.6, leading=11, leftIndent=14, spaceAfter=0),
    'toc3': S('toc3', fontSize=8.2, leading=10.6, leftIndent=28, spaceAfter=0, textColor=MUTED),
    'coverbig': S('coverbig', fontName='Body-Bold', fontSize=30, leading=34, textColor=INDIGO, spaceAfter=4),
    'covername': S('covername', fontName='Body-Bold', fontSize=21, leading=26, textColor=CHARCOAL, spaceAfter=3),
    'covertext': S('covertext', fontSize=11.5, leading=16, spaceAfter=3),
    'callout': S('callout', fontSize=9.4, leading=13, spaceAfter=0),
}


def esc(text):
    """Make text safe to put inside a Paragraph (which reads a small XML language)."""
    return str(text).replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')


def P(text, style='body'):
    """A paragraph from already-escaped text that may contain <b>, <i>, <font> tags."""
    return Paragraph(text, STYLES[style])


def inline(text):
    """Escape plain text but keep `backtick` spans as monospace and **bold** as bold (bold is only read outside code spans)."""
    parts = str(text).split('`')
    out = []
    bold = False
    for i, part in enumerate(parts):
        if i % 2 == 1 and i < len(parts) - 1 or (i % 2 == 1 and len(parts) % 2 == 1):
            # A closed code span.
            out.append(f'<font name="Mono" size="8.2" color="#27346A">{esc(part)}</font>')
            continue
        if i % 2 == 1:
            # An unclosed backtick: show it literally.
            part = '`' + part
        pieces = esc(part).split('**')
        for j, piece in enumerate(pieces):
            if j > 0:
                bold = not bold
                out.append('<b>' if bold else '</b>')
            out.append(piece)
    if bold:
        out.append('</b>')
    return ''.join(out)


def Pi(text, style='body'):
    """A paragraph from plain text with `code` and **bold** spans."""
    return Paragraph(inline(text), STYLES[style])


def bullets(items, style='bullet'):
    """A list of bullet paragraphs from plain text items."""
    return [Paragraph(inline(t), STYLES[style], bulletText='•') for t in items]


class Heading(Paragraph):
    """A heading that is registered in the table of contents and the PDF outline."""

    def __init__(self, text, level, key, toc=True):
        # Headings are plain text, so a `code` mark in a title is shown without its backticks.
        text = str(text).replace('`', '')
        super().__init__(esc(text), STYLES['h1' if level == 0 else 'h2' if level == 1 else 'h3'])
        self.toc_skip = not toc
        self.toc_level = level
        self.toc_text = text
        self.toc_key = key


_counter = [0]


def H(text, level=0, toc=True):
    """Make a heading with a unique bookmark key (toc=False keeps it out of the printed contents but not out of the PDF outline)."""
    _counter[0] += 1
    return Heading(text, level, f'h{_counter[0]}', toc)


def make_table(rows, widths, header=True, zebra=False, style_extra=None, repeat=True):
    """A bordered table. `rows` hold Paragraphs or text; text is wrapped automatically."""
    data = []
    for r_index, row in enumerate(rows):
        cells = []
        for cell in row:
            if isinstance(cell, str):
                cells.append(Paragraph(inline(cell), STYLES['cellh' if header and r_index == 0 else 'cell']))
            else:
                cells.append(cell)
        data.append(cells)
    t = LongTable(data, colWidths=widths, repeatRows=1 if (header and repeat) else 0)
    style = [
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('LINEBELOW', (0, 0), (-1, -1), 0.4, RULE),
        ('LINEBEFORE', (0, 0), (0, -1), 0.4, RULE), ('LINEAFTER', (-1, 0), (-1, -1), 0.4, RULE),
        ('LINEABOVE', (0, 0), (-1, 0), 0.6, RULE),
        ('LEFTPADDING', (0, 0), (-1, -1), 4), ('RIGHTPADDING', (0, 0), (-1, -1), 4),
        ('TOPPADDING', (0, 0), (-1, -1), 3), ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
    ]
    if header:
        style += [('BACKGROUND', (0, 0), (-1, 0), LIGHT), ('LINEBELOW', (0, 0), (-1, 0), 0.8, INDIGO)]
    if zebra:
        for i in range(1 if header else 0, len(data)):
            if i % 2 == 0:
                style.append(('BACKGROUND', (0, i), (-1, i), colors.HexColor('#FAFBFC')))
    if style_extra:
        style += style_extra
    t.setStyle(TableStyle(style))
    return t


def callout(text, title=None, tone='info'):
    """A quiet boxed note: light background, indigo bar on the left."""
    body = []
    if title:
        body.append(Paragraph(f'<b>{esc(title)}</b>', STYLES['callout']))
    body.append(Paragraph(inline(text), STYLES['callout']))
    t = Table([[body]], colWidths=[CONTENT_W])
    t.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), SOFT_INDIGO if tone == 'info' else colors.HexColor('#FFF7E6')),
        ('LINEBEFORE', (0, 0), (0, -1), 2.2, INDIGO if tone == 'info' else colors.HexColor('#B7791F')),
        ('LEFTPADDING', (0, 0), (-1, -1), 9), ('RIGHTPADDING', (0, 0), (-1, -1), 8),
        ('TOPPADDING', (0, 0), (-1, -1), 6), ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
    ]))
    return t


# ---- code wrapping -------------------------------------------------------------------------------
def wrap_code(line, width_chars, indent_unit=2):
    """Cut one source line into pieces that fit `width_chars` monospace characters, keeping its indentation."""
    expanded = line.replace('\t', '    ').rstrip()
    lead = len(expanded) - len(expanded.lstrip(' '))
    pieces = []
    rest = expanded
    first = True
    # Continuation lines are indented two spaces more than the original line.
    while True:
        room = width_chars - (0 if first else 0)
        if len(rest) <= room:
            pieces.append(rest)
            break
        # Prefer to break after a space or punctuation near the end of the room.
        cut = room
        for i in range(room, max(room - 24, lead + 4), -1):
            if rest[i - 1] in ' ,;({[)' and i > lead + 2:
                cut = i
                break
        pieces.append(rest[:cut].rstrip() if rest[:cut].strip() else rest[:cut])
        rest = ' ' * (lead + indent_unit) + rest[cut:].lstrip()
        first = False
    return pieces


def code_html(line, width_chars):
    """Turn one source line into HTML for a Paragraph: indentation kept, long lines wrapped with a small arrow."""
    pieces = wrap_code(line, width_chars)
    out = []
    for i, piece in enumerate(pieces):
        lead = len(piece) - len(piece.lstrip(' '))
        body = esc(piece.lstrip(' '))
        text = '&nbsp;' * lead + body
        if i > 0:
            text = '<font color="#9AA1AE">↳</font>' + text[len('&nbsp;'):] if lead > 0 else '<font color="#9AA1AE">↳</font>' + text
        out.append(text)
    return '<br/>'.join(out)


# ---- document template -----------------------------------------------------------------------------
class ManualDoc(BaseDocTemplate):
    """The document: a cover page without header or footer, then body pages with both."""

    def __init__(self, filename, member, area, **kw):
        super().__init__(filename, pagesize=A4, leftMargin=MARGIN_X, rightMargin=MARGIN_X,
                         topMargin=MARGIN_TOP, bottomMargin=MARGIN_BOTTOM,
                         title=f"FINDIT Technical Study Manual: {member['name']}",
                         author='Group INDIGO', subject=f"Area {area['number']}: {area['title']}",
                         creator='FINDIT manuals generator', **kw)
        self.member = member
        self.area = area
        cover = Frame(MARGIN_X, MARGIN_BOTTOM, CONTENT_W, PAGE_H - MARGIN_TOP - MARGIN_BOTTOM, id='cover', leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0)
        body = Frame(MARGIN_X, MARGIN_BOTTOM, CONTENT_W, PAGE_H - MARGIN_TOP - MARGIN_BOTTOM, id='body', leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0)
        self.addPageTemplates([PageTemplate(id='cover', frames=[cover]), PageTemplate(id='body', frames=[body], onPage=self._decorate)])

    def _decorate(self, canv, doc):
        """Header and footer of every body page."""
        canv.saveState()
        canv.setFont('Body', 7.8)
        canv.setFillColor(MUTED)
        canv.drawString(MARGIN_X, PAGE_H - 36, 'INDIGO  ·  FINDIT  ·  Technical Study Manual')
        canv.drawRightString(PAGE_W - MARGIN_X, PAGE_H - 36, f"{self.member['name']}  ·  {self.member['matric']}")
        canv.setStrokeColor(RULE)
        canv.setLineWidth(0.5)
        canv.line(MARGIN_X, PAGE_H - 42, PAGE_W - MARGIN_X, PAGE_H - 42)
        canv.line(MARGIN_X, 42, PAGE_W - MARGIN_X, 42)
        canv.drawString(MARGIN_X, 31, f"Area {self.area['number']}: {self.area['title']}")
        canv.drawRightString(PAGE_W - MARGIN_X, 31, f'Page {doc.page}')
        canv.restoreState()

    def afterFlowable(self, flowable):
        """Register headings in the table of contents and the PDF outline."""
        if isinstance(flowable, Heading):
            if not flowable.toc_skip:
                self.notify('TOCEntry', (flowable.toc_level, flowable.toc_text, self.page, flowable.toc_key))
            self.canv.bookmarkPage(flowable.toc_key)
            self.canv.addOutlineEntry(flowable.toc_text, flowable.toc_key, flowable.toc_level, closed=flowable.toc_level > 0)


def make_toc():
    """The table of contents flowable with three levels."""
    toc = TableOfContents()
    toc.levelStyles = [STYLES['toc1'], STYLES['toc2'], STYLES['toc3']]
    toc.dotsMinLevel = 0
    return toc


# ---- diagrams -------------------------------------------------------------------------------------
def _arrow(d, x1, y1, x2, y2, color=MUTED):
    """Draw a line with a small arrow head at (x2, y2)."""
    d.add(Line(x1, y1, x2, y2, strokeColor=color, strokeWidth=1))
    import math
    ang = math.atan2(y2 - y1, x2 - x1)
    size = 5
    p1 = (x2 - size * math.cos(ang - 0.45), y2 - size * math.sin(ang - 0.45))
    p2 = (x2 - size * math.cos(ang + 0.45), y2 - size * math.sin(ang + 0.45))
    d.add(Polygon([x2, y2, p1[0], p1[1], p2[0], p2[1]], fillColor=color, strokeColor=color, strokeWidth=0.5))


def _box(d, x, y, w, h, lines, fill=WHITE, stroke=INDIGO, bold_first=True, size=8, text_color=CHARCOAL):
    """A rounded-looking box with centred lines of text."""
    d.add(Rect(x, y, w, h, rx=3, ry=3, fillColor=fill, strokeColor=stroke, strokeWidth=0.9))
    n = len(lines)
    line_h = size + 2.2
    top = y + h / 2 + (n * line_h) / 2 - size
    for i, text in enumerate(lines):
        font = 'Body-Bold' if (i == 0 and bold_first) else 'Body'
        d.add(String(x + w / 2, top - i * line_h, text, fontName=font, fontSize=size, fillColor=text_color if i else (INDIGO if fill == WHITE else text_color), textAnchor='middle'))


def flow_diagram(steps, highlight=None, per_row=3, box_w=148, box_h=46, gap_x=24, gap_y=26, title=None):
    """A left-to-right chain of boxes that wraps into rows (read like text). `steps` are lists of lines.

    The boxes whose index is in `highlight` are filled indigo to show the student's own part."""
    highlight = set(highlight or [])
    rows = (len(steps) + per_row - 1) // per_row
    width = per_row * box_w + (per_row - 1) * gap_x
    top_pad = 16 if title else 2
    height = rows * box_h + (rows - 1) * gap_y + top_pad + 4
    d = Drawing(width, height)
    if title:
        d.add(String(0, height - 10, title, fontName='Body-Bold', fontSize=8.4, fillColor=MUTED))
    pos = []
    for i, lines in enumerate(steps):
        r, c = divmod(i, per_row)
        # Even rows run left to right, odd rows right to left (a snake), so each arrow is short.
        col = c if r % 2 == 0 else per_row - 1 - c
        x = col * (box_w + gap_x)
        y = height - top_pad - (r + 1) * box_h - r * gap_y
        pos.append((x, y))
        hot = i in highlight
        _box(d, x, y, box_w, box_h, lines, fill=INDIGO if hot else WHITE, stroke=INDIGO, text_color=WHITE if hot else CHARCOAL)
    for i in range(len(steps) - 1):
        (x1, y1), (x2, y2) = pos[i], pos[i + 1]
        if abs(y1 - y2) < 1:
            if x2 > x1:
                _arrow(d, x1 + box_w, y1 + box_h / 2, x2, y2 + box_h / 2)
            else:
                _arrow(d, x1, y1 + box_h / 2, x2 + box_w, y2 + box_h / 2)
        else:
            _arrow(d, x1 + box_w / 2, y1, x2 + box_w / 2, y2 + box_h)
    return d
