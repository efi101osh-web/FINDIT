"""Builds the six individual study manuals (PDF) for group INDIGO.

Run:  python3 build_manuals.py            (all six)      python3 build_manuals.py 1 3   (only members 1 and 3)

Everything about the code is read from the real project files at build time, so line numbers always match the source.
The hand-written teaching text for each area lives in content_area1.py ... content_area6.py.
"""
import importlib
import json
import os
import re
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

from reportlab.lib import colors
from reportlab.platypus import Paragraph, Spacer, PageBreak, KeepTogether, NextPageTemplate, CondPageBreak, LongTable, TableStyle
from reportlab.graphics.shapes import Drawing, Rect, String

from pdfstyle import (STYLES, CONTENT_W, INDIGO, CHARCOAL, LIGHT, MUTED, RULE, SOFT_INDIGO, WHITE, ManualDoc, H, P, Pi, esc, inline,
                      bullets, make_table, callout, code_html, make_toc, flow_diagram, _box, _arrow, ParagraphStyle)
from members import GROUP, PROJECT_TITLE, MEMBERS, AREA_TITLES, AREA_ONE_LINE
from ownership import owner_of
from linetable import (load_analysis, dependency_maps, file_section, comment_above, term_notes, ROOT)
from concepts import CONCEPTS, TERMS
from content_shared import INTRO, HOW_TO_READ, architecture_diagram, journey_diagram, JOURNEY_NOTES
from autoqa import auto_questions

OUT_DIR = os.path.join(ROOT, 'PROJECT_DOCUMENTATION_PDFS')
# Where the temporary analysis file is written (set MANUAL_SCRATCH to choose another folder).
SCRATCH = os.environ.get('MANUAL_SCRATCH', os.path.join(tempfile.gettempdir(), 'findit-manuals'))
ANALYSIS_JSON = os.path.join(SCRATCH, 'analysis.json')
BUILD_DATE = '5 December 2026'

# ------------------------------------------------------------------------------------------------
# Loading the project facts
# ------------------------------------------------------------------------------------------------
ALL_FILES = [l.strip() for l in open(os.path.join(HERE, 'build_files.txt'), encoding='utf8') if l.strip()]


def ensure_analysis():
    """Run the syntax-tree analyser (analyze.js) so the facts always match the current source."""
    os.makedirs(SCRATCH, exist_ok=True)
    subprocess.check_call(['node', os.path.join(HERE, 'analyze.js'), ROOT, ANALYSIS_JSON])


def read_source(path):
    """All lines of a project file."""
    with open(os.path.join(ROOT, path), encoding='utf8') as fh:
        return fh.read().split('\n')


def find_line(path, snippet, occurrence=1):
    """The 1-based number of the line where `snippet` appears (in a code line, not a comment-only line)."""
    count = 0
    for i, text in enumerate(read_source(path), start=1):
        s = text.strip()
        if s.startswith('//') or s.startswith('*') or s.startswith('/*'):
            continue
        if snippet in text:
            count += 1
            if count == occurrence:
                return i
    raise ValueError(f'snippet not found in {path}: {snippet!r} (occurrence {occurrence})')


MONO_CHARS = int((CONTENT_W - 32 - 10) / (7.4 * 0.602))


def code_block(path, start, end):
    """A real excerpt of the source with its true line numbers, on a light grey background."""
    lines = read_source(path)
    rows = []
    for n in range(start, end + 1):
        rows.append([Paragraph(f'<font color="#6B7280">{n}</font>', STYLES['codeblock']), Paragraph(code_html(lines[n - 1], MONO_CHARS), STYLES['codeblock'])])
    t = LongTable(rows, colWidths=[32, CONTENT_W - 32])
    t.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor('#F6F7F9')), ('BOX', (0, 0), (-1, -1), 0.4, RULE),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'), ('LEFTPADDING', (0, 0), (-1, -1), 4), ('RIGHTPADDING', (0, 0), (-1, -1), 4),
        ('TOPPADDING', (0, 0), (-1, -1), 1.2), ('BOTTOMPADDING', (0, 0), (-1, -1), 1.2),
    ]))
    return t


REF = re.compile(r'\{L:([^|}]+)\|([^|}]+?)(?:\|(\d+))?\}')


def resolve_refs(obj):
    """Replace every {L:file|snippet} (or {L:file|snippet|2} for the 2nd match) in the content by the real line number."""
    if isinstance(obj, str):
        return REF.sub(lambda m: str(find_line(m.group(1), m.group(2), int(m.group(3) or 1))), obj)
    if isinstance(obj, list):
        return [resolve_refs(x) for x in obj]
    if isinstance(obj, tuple):
        return tuple(resolve_refs(x) for x in obj)
    if isinstance(obj, dict):
        return {k: resolve_refs(v) for k, v in obj.items()}
    return obj


def module_exports(path):
    """Names listed in `module.exports = {...}` (CommonJS files)."""
    text = '\n'.join(read_source(path))
    m = re.search(r'module\.exports\s*=\s*\{([^}]*)\}', text)
    if m:
        return [x.split(':')[0].strip() for x in m.group(1).split(',') if x.strip()]
    m = re.search(r'module\.exports\s*=\s*([A-Za-z_$][\w$]*)\s*;', text)
    return [m.group(1)] if m else []


def top_level_names(fa):
    """Top-level constants and variables of a JavaScript file with the comment written above each."""
    out = []
    for ln in fa['lines']:
        m = re.match(r'^(const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(.*)$', ln['text'])
        if not m or ln['comment']:
            continue
        rest = m.group(3)
        if rest.startswith('require(') or re.match(r'^\(?\s*(async\s*)?\(?[\w, {}=]*\)?\s*=>', rest) and 'require' in rest:
            continue
        out.append((ln['n'], m.group(2), comment_above(fa, ln['n'])))
    return out


# ------------------------------------------------------------------------------------------------
# Small building blocks
# ------------------------------------------------------------------------------------------------
STYLES['cellm'] = ParagraphStyle('cellm', parent=STYLES['cell'], fontName='Mono', fontSize=7.2, leading=9.4)


def mono(text):
    """A file path or code word in a table cell."""
    return Paragraph(f'<font name="Mono" size="7.2" color="#27346A">{esc(text)}</font>', STYLES['cell'])


def para_list(items, style='body'):
    """Several plain-text paragraphs."""
    return [Pi(t, style) for t in items]


def numbered(items, style='bullet'):
    """A numbered list of plain-text items."""
    return [Paragraph(inline(t), STYLES[style], bulletText=f'{i}.') for i, t in enumerate(items, start=1)]


def chapter(num, title, hard=True):
    """The chapter start: a page break (or a conditional one) and a numbered heading."""
    return [PageBreak() if hard else CondPageBreak(230), H(f'{num}. {title}', 0)]


def diagram_with_notes(d, notes, caption=None):
    """A diagram followed by a numbered explanation of its arrows."""
    out = [KeepTogether([d, Spacer(1, 4)])]
    if caption:
        out.append(P(f'<i>{esc(caption)}</i>', 'muted'))
    if notes:
        out += numbered(notes, 'bullet')
    out.append(Spacer(1, 6))
    return out


def two_col(rows, widths=(110, None), header=False):
    """A label/description table."""
    w2 = CONTENT_W - widths[0]
    data = [[Paragraph(f'<b>{inline(a)}</b>' if False else inline(a), STYLES['cellb']), Pi(b, 'cell') if isinstance(b, str) else b] for a, b in rows]
    return make_table(data, [widths[0], w2], header=False)


# ------------------------------------------------------------------------------------------------
# The manual of one member
# ------------------------------------------------------------------------------------------------
class Manual:
    """Collects everything needed for one member and produces the story of the PDF."""

    def __init__(self, member, area, analysis, deps):
        self.m = member
        self.a = resolve_refs(area)
        area = self.a
        self.analysis = analysis
        self.uses, self.packages, self.used_by = deps
        self.n = area['number']
        self.files = list(area['files'].keys())
        expected = [f for f in ALL_FILES if owner_of(f) == self.n]
        if set(self.files) != set(expected):
            missing = sorted(set(expected) - set(self.files))
            extra = sorted(set(self.files) - set(expected))
            raise SystemExit(f'Area {self.n}: file list mismatch. missing={missing} extra={extra}')
        self.code_lines = {f: self._code_lines(f) for f in ALL_FILES}

    def _code_lines(self, f):
        fa = self.analysis.get(f)
        if fa:
            return sum(1 for l in fa['lines'] if not l['blank'] and not l['comment'])
        return sum(1 for l in read_source(f) if l.strip() and not l.strip().startswith(('/*', '*', '//')))

    # ---- cover and front matter ----
    def cover(self):
        m, a = self.m, self.a
        bar = Drawing(CONTENT_W, 7)
        bar.add(Rect(0, 0, CONTENT_W, 7, fillColor=INDIGO, strokeColor=INDIGO))
        out = [bar, Spacer(1, 16),
               Paragraph('GROUP INDIGO  ·  INDIVIDUAL TECHNICAL STUDY MANUAL', ParagraphStyle('cv1', parent=STYLES['small'], textColor=MUTED, fontSize=8.6, spaceAfter=0)),
               Spacer(1, 78),
               Paragraph('FINDIT', STYLES['coverbig']),
               Paragraph('Smart Campus Lost &amp; Found Management System', ParagraphStyle('cv2', parent=STYLES['covertext'], fontSize=15, leading=20, textColor=CHARCOAL, spaceAfter=3)),
               Paragraph('Find. Report. Reclaim.', ParagraphStyle('cv3', parent=STYLES['covertext'], textColor=MUTED, fontSize=11)),
               Spacer(1, 56)]
        rule = Drawing(CONTENT_W, 2)
        rule.add(Rect(0, 0, 60, 2, fillColor=INDIGO, strokeColor=INDIGO))
        out += [rule, Spacer(1, 14),
                Paragraph('PREPARED FOR', ParagraphStyle('cv4', parent=STYLES['small'], textColor=MUTED, fontSize=8, spaceAfter=3)),
                Paragraph(esc(m['name']), STYLES['covername']),
                Paragraph(f'Matriculation number  <b>{esc(m["matric"])}</b>', STYLES['covertext']),
                Paragraph(f'Group <b>{GROUP}</b>  ·  Member {m["index"]} of 6', STYLES['covertext']),
                Spacer(1, 26)]
        box = Table_([[Paragraph(f'AREA {a["number"]} OF 6', ParagraphStyle('cv5', parent=STYLES['small'], textColor=INDIGO, fontName='Body-Bold', fontSize=8.6, spaceAfter=2)),
                       ], [Paragraph(esc(a['title']), ParagraphStyle('cv6', parent=STYLES['covertext'], fontName='Body-Bold', fontSize=15, leading=19, textColor=CHARCOAL))],
                      [Paragraph(esc(AREA_ONE_LINE[a['number']]), ParagraphStyle('cv7', parent=STYLES['covertext'], fontSize=9.6, leading=13.4, textColor=MUTED))]])
        out += [box, Spacer(1, 26)]
        rows = [[Paragraph('Member', STYLES['cellh']), Paragraph('Matric no.', STYLES['cellh']), Paragraph('Area', STYLES['cellh'])]]
        extra = []
        for i, mm in enumerate(MEMBERS, start=1):
            mine = mm['index'] == m['index']
            sty = STYLES['cellb'] if mine else STYLES['cell']
            rows.append([Paragraph(esc(mm['name']), sty), Paragraph(esc(mm['matric']), sty), Paragraph(f'{mm["area"]}. {esc(AREA_TITLES[mm["area"]])}', sty)])
            if mine:
                extra.append(('BACKGROUND', (0, i), (-1, i), SOFT_INDIGO))
        out.append(make_table(rows, [175, 62, CONTENT_W - 237], style_extra=extra))
        out += [Spacer(1, 22), Paragraph(f'Written from the project source as it stands on {BUILD_DATE} (last source commit {source_commit()}). Every code line quoted here was read from the real files; nothing is invented.',
                                         ParagraphStyle('cv8', parent=STYLES['small'], textColor=MUTED, fontSize=8.2))]
        out += [NextPageTemplate('body'), PageBreak()]
        return out

    def toc(self):
        return [P('Contents', 'h1'), make_toc(), PageBreak()]

    # ---- chapter 1: introduction ----
    def ch1(self):
        out = chapter(1, 'Introduction to the project', hard=False)
        out[0] = Spacer(1, 0)
        out += para_list(INTRO)
        out.append(H('How to read this manual', 1))
        out += para_list(HOW_TO_READ)
        out.append(H('Where each required part is', 1))
        parts = [('Cover, name, matric number, group, project title', 'Page 1'), ('Table of contents', 'Page 2'), ('Introduction to the project', 'Chapter 1'),
                 ('Application overview', 'Chapter 2'), ('Your assigned responsibility', 'Chapter 3'), ('Detailed workflow of your section', 'Chapter 4'),
                 ('Files and components under your responsibility', 'Chapter 5'), ('Complete code analysis', 'Chapter 6'), ('Line-by-line source-code explanation', 'Chapter 7'),
                 ('Functions and components in detail', 'Chapter 8'), ('Programming concepts and technologies', 'Chapter 9'), ('Technical decisions', 'Chapter 10'),
                 ('Input, processing, output and execution flow', 'Chapter 11'), ('Diagrams and flowcharts', 'Chapter 12'), ('Relationship with the other five members', 'Chapter 13'),
                 ('Common errors and troubleshooting', 'Chapter 14'), ('Limitations', 'Chapter 15'), ('Possible improvements', 'Chapter 16'),
                 ('How to explain my contribution / my code without memorising', 'Chapter 17'), ('Examination questions and answers', 'Chapter 18'),
                 ('Code-tracing exercises', 'Chapter 19'), ('Important points to remember', 'Chapter 20'), ('Technical glossary', 'Chapter 21'),
                 ('Final revision checklist', 'Chapter 22'), ('Coverage matrix: every file and its owner', 'Appendix A')]
        rows = [['Required part', 'Where']] + [[a, b] for a, b in parts]
        out.append(make_table(rows, [CONTENT_W - 90, 90], zebra=True))
        return out

    # ---- chapter 2: overview ----
    def ch2(self):
        out = chapter(2, 'Actual application overview')
        out.append(Pi('FINDIT is a monorepo: one repository with three applications and a documentation folder. The picture below shows the whole system. The round badges show which of the six areas owns each part; the badges filled in indigo are **yours** (Area %d).' % self.n))
        out += diagram_with_notes(architecture_diagram(self.n), [], 'Figure 2.1  The whole system. Arrows show requests and replies; filled badges mark your area.')
        out.append(H('The three parts and the stores', 1))
        out += bullets([
            '**`backend/`**: a Node.js server using Express. It listens for requests under `/api/v1`, checks them, applies the rules and talks to MongoDB (through Mongoose) and to Cloudinary. It is written in CommonJS (`require` / `module.exports`).',
            '**`mobile-app/`**: the phone app, React Native with Expo, written in JavaScript with ES modules (`import` / `export`). It runs in Expo Go on an Android phone. It never talks to the database directly: it only sends requests to the server.',
            '**`admin-dashboard/`**: a React website built with Vite for administrators. It has its own small request client and shows overview numbers, reports, users and claims.',
            '**MongoDB Atlas**: stores users, items (the lost and found reports) and claims. **Cloudinary**: stores the report photos; the server uploads them so the Cloudinary secret never reaches a phone or browser.',
        ])
        out.append(H('The six areas at a glance', 1))
        rows = [['Area', 'Member', 'What it covers']]
        for mm in MEMBERS:
            rows.append([f'{mm["area"]}. {AREA_TITLES[mm["area"]]}', f'{mm["name"]} ({mm["matric"]})', AREA_ONE_LINE[mm['area']]])
        out.append(make_table(rows, [118, 108, CONTENT_W - 226], zebra=True))
        out.append(H('Files outside the six areas', 1))
        out += para_list([
            'Tests, configuration files such as `package.json`, `app.json`, the Postman collection and the `documentation/` folder are part of the project but are not application source code, so they are not in the six areas. The tests are mentioned in the troubleshooting chapter where they help prove that a rule works. The dependency lists (`package.json`) tell you which libraries are installed; this manual only explains a library when the code in your area really uses it.'])
        return out

    # ---- chapter 3: responsibility ----
    def ch3(self):
        a = self.a
        out = chapter(3, 'Your assigned responsibility')
        out.append(H(f'Area {a["number"]}: {a["title"]}', 1))
        out += para_list(a['summary'])
        out.append(H('What you must be able to explain', 1))
        out += bullets(a['scope'])
        out.append(H('How the work was divided, and why it is fair', 1))
        counts = {}
        for f in ALL_FILES:
            o = owner_of(f)
            counts.setdefault(o, [0, 0, 0])
            counts[o][0] += 1
            counts[o][1] += self.code_lines[f]
            fa = self.analysis.get(f)
            counts[o][2] += len(fa['functions']) if fa else 0
        rows = [['Area', 'Member', 'Files', 'Code lines', 'Functions']]
        for mm in MEMBERS:
            c = counts[mm['area']]
            rows.append([f'{mm["area"]}. {AREA_TITLES[mm["area"]]}', mm['name'], str(c[0]), str(c[1]), str(c[2])])
        out.append(make_table(rows, [150, 150, 36, 62, CONTENT_W - 398], zebra=True))
        out.append(Spacer(1, 4))
        out += para_list([
            'The division follows the real workflow of the application (start-up, accounts, server-side reports, phone reports, claims and administration, and the shared front-end foundations), not the number of files. Every file written by the group for the three applications (%d files, about %d lines of code) has exactly one primary owner; the full list is in Appendix A. A file that several areas use (for example the phone request client) belongs to one area, and the other manuals explain how they connect to it.' % (len(ALL_FILES), sum(c[1] for c in counts.values())),
            'The files and lines are not identical in number because the work is not identical in kind: some areas hold long files of simple repeated rules, others hold shorter files with trickier logic (security, searching, claim decisions). The balance aimed for is the amount of material a student must understand and be able to defend, and each area contains both explainable running code and real decision-making.'])
        return out

    # ---- chapter 4: workflow ----
    def ch4(self):
        a = self.a
        out = chapter(4, 'Detailed workflow of your section')
        out += para_list(a['workflow_intro'])
        out += diagram_with_notes(flow_diagram(a['workflow_steps'], a.get('workflow_highlight'), per_row=3, title='Figure 4.1  The path of one typical action through your section'), a['workflow_arrows'])
        for title, paras in a['workflow']:
            out.append(H(title, 1))
            out += para_list(paras) if isinstance(paras, list) else [Pi(paras)]
        return out

    # ---- chapter 5: files ----
    def ch5(self):
        a = self.a
        out = chapter(5, 'Files and components under your responsibility')
        out.append(Pi(f'There are **{len(self.files)} files** in your area, holding **{sum(self.code_lines[f] for f in self.files)} lines of code** (lines that are not blank and not only a comment). They are listed in the order in which chapter 7 explains them.'))
        rows = [['No.', 'File', 'Code lines', 'What it is for']]
        for i, f in enumerate(self.files, start=1):
            rows.append([str(i), mono(f), str(self.code_lines[f]), Pi(a['files'][f]['purpose'], 'cell')])
        out.append(make_table(rows, [22, 168, 36, CONTENT_W - 226], zebra=True))
        out.append(H('Components and functions at a glance', 1))
        rows = [['Name', 'Kind', 'File', 'Lines']]
        for f in self.files:
            fa = self.analysis.get(f)
            if not fa:
                continue
            for fn in sorted(fa['functions'], key=lambda x: x['startLine']):
                if fn['kind'] == 'constructor':
                    continue
                short = os.path.basename(f)
                rows.append([Paragraph(f'<font name="Mono" size="7.2">{esc(fn["name"])}</font>', STYLES['cell']), fn['kind'] + (' (async)' if fn['async'] else ''), mono(short), f'{fn["startLine"]}–{fn["endLine"]}'])
        out.append(make_table(rows, [140, 80, 200, CONTENT_W - 420], zebra=True))
        return out

    # ---- chapter 6: code analysis ----
    def ch6(self):
        out = chapter(6, 'Complete code analysis')
        out.append(H('Who loads whom', 1))
        out.append(Pi('Each file starts by loading what it needs. This table follows every `import` / `require` in your files. "Project files" are other files of FINDIT (with the area that owns them); "packages" are libraries installed with npm.'))
        rows = [['File', 'Loads (project files)', 'Loads (packages)', 'Loaded by']]
        for f in self.files:
            def fmt(lst):
                return '<br/>'.join(f'<font name="Mono" size="6.6">{esc(u)}</font> <font color="#6B7280">(A{owner_of(u)})</font>' if owner_of(u) else f'<font name="Mono" size="6.6">{esc(u)}</font>' for u in lst) or '<font color="#6B7280">none</font>'
            pk = '<br/>'.join(f'<font name="Mono" size="6.6">{esc(p)}</font>' for p in self.packages.get(f, [])) or '<font color="#6B7280">none</font>'
            rows.append([mono(os.path.basename(f)), Paragraph(fmt(self.uses.get(f, [])), STYLES['cell']), Paragraph(pk, STYLES['cell']), Paragraph(fmt(self.used_by.get(f, [])), STYLES['cell'])])
        out.append(make_table(rows, [92, 160, 80, CONTENT_W - 332], zebra=True))
        out.append(H('Top-level constants and variables', 1))
        out.append(Pi('These are the names declared at the top level of each file (not inside a function), with the plain-English comment the group wrote above each one.'))
        rows = [['File', 'Line', 'Name', 'What the comment says']]
        for f in self.files:
            fa = self.analysis.get(f)
            if not fa:
                continue
            for n, name, c in top_level_names(fa):
                rows.append([mono(os.path.basename(f)), str(n), mono(name), c or '(see the line-by-line table)'])
        out.append(make_table(rows, [100, 28, 112, CONTENT_W - 240], zebra=True) if len(rows) > 1 else Pi('No top-level constants other than loaded modules.'))
        out.append(H('State, hooks and exports', 1))
        rows = [['File', 'Line', 'Kind', 'Detail']]
        for f in self.files:
            fa = self.analysis.get(f)
            if not fa:
                continue
            for st in fa['states']:
                rows.append([mono(os.path.basename(f)), str(st['line']), 'state', Paragraph(f'<font name="Mono" size="7">{esc(st["text"][:90])}</font>', STYLES['cell'])])
            for hk in fa['hooks']:
                if hk['name'] in ('useState',):
                    continue
                rows.append([mono(os.path.basename(f)), str(hk['line']), 'hook', Paragraph(f'<font name="Mono" size="7">{esc(hk["name"])}</font>', STYLES['cell'])])
            ex = [e['name'] for e in fa['exports']] or module_exports(f)
            if ex:
                rows.append([mono(os.path.basename(f)), '', 'exports', Paragraph(f'<font name="Mono" size="7">{esc(", ".join(ex))}</font>', STYLES['cell'])])
        if len(rows) > 1:
            out.append(make_table(rows, [112, 30, 44, CONTENT_W - 186], zebra=True))
        else:
            out.append(Pi('Your files declare no React state or hooks.'))
        out.append(H('Packages used by your files', 1))
        pk_notes = self.a.get('package_notes', {})
        used = []
        for f in self.files:
            for p in self.packages.get(f, []):
                if p not in used:
                    used.append(p)
        if used:
            rows = [['Package', 'What it is and why your files use it']]
            for p in used:
                rows.append([mono(p), pk_notes.get(p, PACKAGE_NOTES.get(p, 'A library installed with npm.'))])
            out.append(make_table(rows, [130, CONTENT_W - 130], zebra=True))
        else:
            out.append(Pi('Your files load only other project files and built-in Node modules.'))
        return out

    # ---- chapter 7: line by line ----
    def ch7(self):
        out = chapter(7, 'Line-by-line source-code explanation')
        out.append(Pi(f'This chapter explains every code line of the **{len(self.files)} files** in your area, in the order of chapter 5. Line numbers are the real line numbers of the files in the repository. If you change a file, the numbers shift; this manual describes the project as it stood on {BUILD_DATE}.'))
        self.row_counts = {}
        for f in self.files:
            fa = self.analysis.get(f)
            flow, rows = file_section(f, fa, self.a['files'][f], self.uses, self.packages, self.used_by, owner_of, AREA_TITLES)
            self.row_counts[f] = len(rows)
            out.append(CondPageBreak(190))
            out += flow
        return out

    # ---- chapter 8: functions in detail ----
    def ch8(self):
        out = chapter(8, 'Functions and components in detail')
        out.append(Pi('The line-by-line tables show what each line does. This chapter steps back and explains the most important functions and components of your area as a whole: what goes in, what happens, what comes out and what can go wrong.'))
        for fn in self.a['functions']:
            out.append(H(f'{fn["name"]}  ({fn["file"]})', 1, toc=False))
            rows = [('What it is', fn['what']), ('Input', fn['input']), ('Output', fn['output'])]
            out.append(two_col(rows, widths=(70, None)))
            out.append(Spacer(1, 3))
            out.append(P('<b>What happens, step by step</b>', 'h4'))
            out += numbered(fn['steps'])
            out.append(P('<b>If something goes wrong</b>', 'h4'))
            out.append(Pi(fn['fails']))
            out.append(P('<b>Why it exists</b>', 'h4'))
            out.append(Pi(fn['why']))
        return out

    # ---- chapter 9: concepts ----
    def ch9(self):
        out = chapter(9, 'Programming concepts and technologies')
        out.append(Pi('Only concepts that really appear in the code of your area are explained here. Each entry gives a definition, a plain-language picture, why the project needs it, where to find it in your files, common mistakes and a question an examiner might ask.'))
        sources = {f: read_source(f) for f in self.files}
        found = 0
        for c in CONCEPTS:
            rx = re.compile(c['detect'])
            hits = []
            for f, lines in sources.items():
                for i, text in enumerate(lines, start=1):
                    s = text.strip()
                    if not s or s.startswith(('//', '/*', '*')):
                        continue
                    if rx.search(text):
                        hits.append((f, i))
                        break
            if not hits:
                continue
            found += 1
            where = ', '.join(f'`{os.path.basename(f)}` line {i}' for f, i in hits[:4]) + (f' and {len(hits) - 4} more file(s)' if len(hits) > 4 else '')
            block = [H(c['title'], 1, toc=False),
                     two_col([('Definition', c['define']), ('In simple words', c['simple']), ('Why the project needs it', c['why']),
                              ('Where it appears in your files', where), ('Common mistakes', c['mistakes'])], widths=(108, None)),
                     Spacer(1, 2), Pi(f'**Examiner question:** {c["q"]}', 'a'), Pi(f'**Answer:** {c["a"]}', 'a')]
            out.append(KeepTogether(block[:2]))
            out += block[2:]
        return out

    # ---- chapter 10: decisions ----
    def ch10(self):
        out = chapter(10, 'Explanation of technical decisions', hard=False)
        out.append(Pi('For each important choice in your area: what the code does, why that approach was taken, what the alternative was, and what the choice costs. The decision numbers (D-0xx) refer to `documentation/DECISIONS.md`, where the group recorded these choices when they were made.'))
        for d in self.a['decisions']:
            out.append(KeepTogether([H(d['title'], 1, toc=False), two_col([('What was decided', d['what']), ('Why', d['why']), ('Alternative', d['alt']), ('Consequence', d['cost'])], widths=(86, None))]))
        return out

    # ---- chapter 11: input / processing / output ----
    def ch11(self):
        out = chapter(11, 'Input, processing, output and execution flow')
        out += para_list(self.a['io_intro'])
        rows = [['Stage', 'Input', 'Processing', 'Output']]
        for r in self.a['io']:
            rows.append([Pi(r[0], 'cellb'), Pi(r[1], 'cell'), Pi(r[2], 'cell'), Pi(r[3], 'cell')])
        out.append(make_table(rows, [86, 118, CONTENT_W - 86 - 118 - 112, 112], zebra=True))
        out.append(H('Before, during and after your code runs', 1))
        for label, key in (('Before', 'before'), ('During', 'during'), ('After', 'after')):
            out.append(P(f'<b>{label}</b>', 'h4'))
            out += bullets(self.a['phases'][key])
        return out

    # ---- chapter 12: diagrams ----
    def ch12(self):
        out = chapter(12, 'Important diagrams and flowcharts')
        out.append(Pi('Figure 12.1 repeats the architecture with your area marked; the figures after it are drawn from your own files. Read each arrow as "then" or "sends to", and use the numbered notes below each figure to see what travels along it.'))
        out += diagram_with_notes(architecture_diagram(self.n), [], 'Figure 12.1  The architecture of FINDIT. Filled badges mark the parts your area owns.')
        for i, dg in enumerate(self.a['diagrams'], start=1):
            out.append(H(dg['title'], 1))
            out += diagram_with_notes(flow_diagram(dg['steps'], dg.get('highlight'), per_row=dg.get('per_row', 3), box_w=dg.get('box_w', 148), box_h=dg.get('box_h', 46), title=f'Figure 12.{i + 1}  {dg["title"]}'), dg['arrows'])
        return out

    # ---- chapter 13: relationship ----
    def ch13(self):
        out = chapter(13, 'Relationship with the other five members')
        out.append(Pi('No area works alone. The overall journey below follows one found item from the server starting up to an administrator deciding a claim. The boxes filled in indigo are the steps where **your** area does the work.'))
        out += diagram_with_notes(journey_diagram(self.n), JOURNEY_NOTES, 'Figure 13.1  One found item across the six areas. Filled boxes belong to your area.')
        out.append(H('Your connections in detail', 1))
        for c in self.a['connections']:
            other = c['area']
            mem = next(mm for mm in MEMBERS if mm['area'] == other)
            out.append(KeepTogether([P(f'<b>Area {other}: {esc(AREA_TITLES[other])}</b>  ·  {esc(mem["name"])}  ·  {c["direction"]}', 'h4'),
                                     two_col([('What is exchanged', c['exchange']), ('Files that connect', c['files']), ('If the link fails', c['failure'])], widths=(96, None))]))
        out.append(H('Why the six areas must work together', 1))
        out += para_list(self.a['together'])
        return out

    # ---- chapters 14-16 ----
    def ch14(self):
        out = chapter(14, 'Common implementation errors and troubleshooting', hard=False)
        rows = [['Problem', 'Likely cause', 'How to find and fix it']]
        for p, c, f in self.a['errors']:
            rows.append([Pi(p, 'cellb'), Pi(c, 'cell'), Pi(f, 'cell')])
        out.append(make_table(rows, [130, 140, CONTENT_W - 270], zebra=True))
        return out

    def ch15(self):
        out = chapter(15, 'Limitations of the assigned implementation', hard=False)
        out.append(Pi('These are real limits found by reading the code and the project\'s own status document. Saying them honestly in a defence is a strength: it shows that you understand what the code does not do.'))
        out += numbered(self.a['limitations'])
        return out

    def ch16(self):
        out = chapter(16, 'Possible improvements', hard=False)
        out.append(Pi('These are reasonable next steps, not features that exist. If asked, present them as ideas for future work.'))
        out += numbered(self.a['improvements'])
        return out

    # ---- chapter 17: defence ----
    def ch17(self):
        a = self.a
        out = chapter(17, 'Practical explanation for project defence')
        out.append(H('HOW TO EXPLAIN MY CONTRIBUTION TO THE LECTURER', 1))
        out.append(P('<b>The one-minute version</b>', 'h4'))
        out += para_list(a['defend_short'])
        out.append(P('<b>The full explanation (about four minutes)</b>', 'h4'))
        out += para_list(a['defend_full'])
        out.append(P('<b>If the lecturer opens a file</b>', 'h4'))
        out += bullets(a['defend_tips'])
        out.append(H('HOW TO EXPLAIN MY CODE WITHOUT MEMORISING IT', 1))
        out.append(Pi('You do not need to remember lines. Remember a method and apply it to any line you are shown.'))
        out += numbered([
            '**Read the name.** Names in this project are in plain English (`createApp`, `validate`, `sessionReply`). The name usually says the purpose.',
            '**Find the input.** Look at the parameters of the function or at the variable on the right of `=`. Ask: where does this come from? (the request, another file, the database, the user).',
            '**Find the operation.** What single thing does the line do to the input: compare, copy, call, wait, throw, return?',
            '**Find the output.** What does the line produce: a returned value, a changed variable, a reply to the client, a screen change, or an error?',
            '**Find the neighbours.** Read the line above (what it received) and below (who uses the result). Use the "Loaded by" list in chapter 7 to say who depends on the file.',
            '**Say why it is needed.** Finish with "if this line were removed, then ..." using the "what if" notes in this manual.',
        ])
        out.append(Pi('Below are worked examples from your own files, each with its real line number. Practise saying the six steps aloud.'))
        for i, ex in enumerate(a['memorise'], start=1):
            n = find_line(ex['file'], ex['find'], ex.get('occurrence', 1))
            end = n + ex.get('span', 1) - 1
            block = [H(f'Example {i}: {ex["title"]}', 2, toc=False), Pi(f'`{ex["file"]}`, line {n}' + (f' to {end}' if end > n else '')), code_block(ex['file'], n, end), Spacer(1, 3),
                     two_col([('Purpose', ex['purpose']), ('Input', ex['input']), ('Operation', ex['operation']), ('Output', ex['output']), ('Neighbours', ex['relation']), ('Why needed', ex['why'])], widths=(70, None))]
            out.append(KeepTogether(block[:3]))
            out += block[3:]
        return out

    # ---- chapter 18: questions ----
    def ch18(self):
        a = self.a
        out = chapter(18, 'Examination questions and answers')
        qa = list(a['qa']) + [(c, q + '  (from the code)', an) for c, q, an in auto_questions(self.files, self.analysis, self.used_by, self.uses)]
        tracing_count = len(a['tracing'])
        total = len(qa) + tracing_count
        out.append(Pi(f'There are **{total} questions** for your area: {len(qa)} below and {tracing_count} code-tracing exercises in chapter 19 (category G). Cover the answer, answer aloud, then compare. Most questions were written for your area. Those marked (from the code) were produced from your files\' own comments and structure, so each states exactly where in the code the answer comes from.'))
        order = ['A. Basic understanding', 'B. Code understanding', 'C. Technical concepts', 'D. Workflow questions', 'E. Why questions', 'F. What-if questions',
                 'G. Practical code-tracing questions', 'H. Critical examination questions', 'I. Integration questions', 'J. Limitation and improvement questions']
        number = 0
        for cat in order:
            items = [x for x in qa if x[0] == cat]
            if not items and cat != 'G. Practical code-tracing questions':
                continue
            out.append(H(cat, 1))
            if cat.startswith('G.'):
                out.append(Pi(f'The {tracing_count} questions of this category are in chapter 19, each with the real code and a full answer.'))
                continue
            for _, q, an in items:
                number += 1
                out.append(KeepTogether([Paragraph(f'Q{number}. ' + inline(q), STYLES['q']), Pi(an, 'a')]))
        self.question_total = total
        return out

    # ---- chapter 19: tracing ----
    def ch19(self):
        out = chapter(19, 'Practical code-tracing exercises')
        out.append(Pi('Each exercise shows real code from your files with its real line numbers. Trace it yourself first (decide what happens, in order), then read the answer.'))
        for i, t in enumerate(self.a['tracing'], start=1):
            n = find_line(t['file'], t['find'], t.get('occurrence', 1))
            end = n + t.get('span', 6) - 1
            block = [H(f'Exercise {i}: {t["title"]}', 1), Pi(f'`{t["file"]}`, lines {n}–{end}'), code_block(t['file'], n, end), Spacer(1, 3)]
            out.append(KeepTogether(block))
            out.append(Pi('**Situation / question:** ' + t['question'], 'a'))
            out.append(Pi('**Answer:** ' + t['answer'], 'a'))
        return out

    # ---- chapters 20-22 ----
    def ch20(self):
        out = chapter(20, 'Important points to remember', hard=False)
        out += numbered(self.a['points'])
        return out

    def ch21(self):
        out = chapter(21, 'Technical glossary', hard=False)
        entries = dict(self.a['glossary'])
        seen = set()
        for f in self.files:
            fa = self.analysis.get(f)
            if not fa:
                continue
            for ln in fa['lines']:
                if ln['comment'] or ln['blank']:
                    continue
                for note in term_notes(ln['text'], seen, limit=3):
                    k, _, v = note.partition('`: ')
                    k = k.strip('`')
                    entries.setdefault(k, v)
        rows = [['Term', 'Meaning in this project']]
        for k in sorted(entries, key=lambda s: s.lower()):
            rows.append([mono(k), Pi(entries[k], 'cell')])
        out.append(make_table(rows, [120, CONTENT_W - 120], zebra=True))
        return out

    def ch22(self):
        out = chapter(22, 'Final revision checklist', hard=False)
        out.append(Pi('Tick each line when you can do it **without looking at this manual**.'))
        items = list(self.a['checklist'])
        for f in self.files:
            users = self.used_by.get(f, [])
            items.append(f'Say what `{os.path.basename(f)}` is for' + (f' and name a file that loads it (for example `{os.path.basename(users[0])}`).' if users else ' and how it starts running.'))
        rows = [[Paragraph('<font name="Mono" size="9">[   ]</font>', STYLES['cell']), Pi(t, 'cell')] for t in items]
        out.append(make_table(rows, [30, CONTENT_W - 30], header=False))
        return out

    def appendixA(self):
        out = [PageBreak(), H('Appendix A. Coverage matrix: every file and its owner', 0)]
        out.append(Pi('This is the internal checklist that was used to make sure no file of the three applications is forgotten or owned twice. Your area is in bold.'))
        rows = [['No.', 'File', 'Area', 'Owner', 'Code lines']]
        for i, f in enumerate(ALL_FILES, start=1):
            o = owner_of(f)
            mem = next(mm for mm in MEMBERS if mm['area'] == o)
            sty = STYLES['cellb'] if o == self.n else STYLES['cell']
            rows.append([Paragraph(str(i), sty), Paragraph(f'<font name="Mono" size="6.8">{esc(f)}</font>', sty), Paragraph(str(o), sty), Paragraph(esc(mem['name']), sty), Paragraph(str(self.code_lines[f]), sty)])
        out.append(make_table(rows, [24, 262, 28, 130, CONTENT_W - 444], zebra=True))
        return out

    def story(self):
        s = []
        s += self.cover()
        s += self.toc()
        for fn in (self.ch1, self.ch2, self.ch3, self.ch4, self.ch5, self.ch6, self.ch7, self.ch8, self.ch9, self.ch10, self.ch11, self.ch12, self.ch13,
                   self.ch14, self.ch15, self.ch16, self.ch17, self.ch18, self.ch19, self.ch20, self.ch21, self.ch22, self.appendixA):
            s += fn()
        return s


def Table_(rows):
    """A one-column panel with a light background and an indigo bar on the left (used on the cover)."""
    from reportlab.platypus import Table
    t = Table(rows, colWidths=[CONTENT_W])
    t.setStyle(TableStyle([('BACKGROUND', (0, 0), (-1, -1), LIGHT), ('LINEBEFORE', (0, 0), (0, -1), 3, INDIGO),
                           ('LEFTPADDING', (0, 0), (-1, -1), 12), ('RIGHTPADDING', (0, 0), (-1, -1), 10),
                           ('TOPPADDING', (0, 0), (-1, -1), 2), ('BOTTOMPADDING', (0, 0), (-1, -1), 2),
                           ('TOPPADDING', (0, 0), (-1, 0), 9), ('BOTTOMPADDING', (0, -1), (-1, -1), 9)]))
    return t


_commit_cache = []


def source_commit():
    """Short hash of the last commit that changed the application source."""
    if not _commit_cache:
        try:
            out = subprocess.check_output(['git', '-C', ROOT, 'log', '-1', '--format=%h', '--', 'backend', 'mobile-app', 'admin-dashboard'], text=True).strip()
        except Exception:
            out = 'unknown'
        _commit_cache.append(out or 'unknown')
    return _commit_cache[0]


PACKAGE_NOTES = {
    'express': 'The web framework. It receives HTTP requests, runs the chain of middleware and routes, and sends replies.',
    'mongoose': 'The library that talks to MongoDB. It defines models (the shape of stored records) and runs queries.',
    'zod': 'A validation library: a schema describes the allowed shape of the data and rejects anything else with clear messages.',
    'jsonwebtoken': 'Creates and checks JWT tokens, the signed passes that prove who is logged in.',
    'bcryptjs': 'Hashes passwords one-way so the real password is never stored (the pure-JavaScript version of bcrypt).',
    'dotenv': 'Reads the `.env` file into `process.env` while developing.',
    'cors': 'Decides which web origins may call the API from a browser.',
    'helmet': 'Adds security headers to every reply.',
    'express-rate-limit': 'Counts requests and blocks an address that tries too often.',
    'multer': 'Reads an uploaded file (a photo) out of a request.',
    'react': 'The library for building screens from components.',
    'react-native': 'Gives React the phone building blocks (View, Text, Pressable ...) that draw native elements.',
    'react-dom': 'Draws React components into a web page (used by the dashboard).',
    'react-dom/client': 'Draws React components into a web page (used by the dashboard).',
    '@react-navigation/native': 'Navigation: holds the screen history and links.',
    '@react-navigation/native-stack': 'A stack of screens: opening one pushes it on top, going back pops it.',
    '@react-navigation/bottom-tabs': 'The tab bar at the bottom of the phone screen.',
    'expo-secure-store': 'Stores a small secret (the login token) in the phone\'s encrypted storage.',
    'expo-constants': 'Tells the app how it was launched (for example the address of the laptop running Expo).',
    'expo-image-picker': 'Opens the phone\'s photo library or camera so a person can choose a picture.',
    'expo-status-bar': 'Controls the colour of the phone\'s clock/battery strip.',
    'expo': 'The Expo helper that registers the app so Expo Go can start it.',
    '@expo/vector-icons': 'The icon set used on buttons and tabs.',
    'chart.js': 'Draws charts on a canvas element (dashboard overview).',
    'vite': 'The tool that serves the dashboard while developing and bundles it for release.',
    '@vitejs/plugin-react': 'Lets Vite understand JSX.',
    'react-native-safe-area-context': 'Keeps content out of the phone\'s notch and system bars.',
    'react-native-screens': 'Uses native screen containers for faster navigation.',
    'path': 'Built into Node: joins and splits file paths.',
    'os': 'Built into Node: reads information about the computer (used to list network addresses).',
    'crypto': 'Built into Node: random numbers and hashing.',
    'fs': 'Built into Node: reads and writes files.',
    'http': 'Built into Node: the basic web server that Express builds on.',
    'child_process': 'Built into Node: starts another program (used to run the tests).',
    'mongodb-memory-server': 'Starts a throwaway MongoDB for tests.',
}


def main():
    wanted = {int(x) for x in sys.argv[1:]} or {m['index'] for m in MEMBERS}
    ensure_analysis()
    analysis = load_analysis(ANALYSIS_JSON)
    deps = dependency_maps(analysis, set(ALL_FILES))
    os.makedirs(OUT_DIR, exist_ok=True)
    report = []
    for m in MEMBERS:
        if m['index'] not in wanted:
            continue
        area = importlib.import_module(f'content_area{m["area"]}').AREA
        area['number'] = m['area']
        manual = Manual(m, area, analysis, deps)
        path = os.path.join(OUT_DIR, m['file'])
        doc = ManualDoc(path, m, area)
        doc.multiBuild(manual.story())
        report.append((m['file'], doc.page, len(manual.files), sum(manual.code_lines[f] for f in manual.files), getattr(manual, 'question_total', 0)))
        print(f'built {m["file"]}: {doc.page} pages, {len(manual.files)} files, {report[-1][3]} code lines, {report[-1][4]} questions', flush=True)
    return report


if __name__ == '__main__':
    main()
