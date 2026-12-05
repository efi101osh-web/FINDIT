"""Builds the per-file sections of a manual: purpose box, dependency table, function table and the
line-by-line table (line number | the real code | what it does).

Everything about the code comes from the real files: the syntax-tree analysis (analysis.json made by analyze.js),
the plain-English comments already written above each statement, and the glossary in concepts.py.
"""
import json
import os
import re

from reportlab.platypus import Paragraph, Spacer, KeepTogether, CondPageBreak

from concepts import TERMS
from pdfstyle import (STYLES, CONTENT_W, esc, inline, Pi, P, H, make_table, callout, code_html, LIGHT, INDIGO, RULE, MUTED)

# The repository's top folder: two levels above this generator folder (documentation/manuals-generator).
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))

# ---------------------------------------------------------------------------------------------------
# glossary matching
# ---------------------------------------------------------------------------------------------------
# Words matched only as a method call: ".name(".
METHOD_TERMS = ['map', 'filter', 'find', 'includes', 'some', 'join', 'split', 'slice', 'sort', 'trim', 'toLowerCase', 'replace', 'push',
                'create', 'select', 'skip', 'limit', 'lean', 'save', 'populate', 'exists', 'updateOne', 'deleteMany', 'countDocuments',
                'findById', 'findOne', 'then', 'catch', 'json', 'status', 'listen', 'navigate', 'goBack', 'addListener', 'safeParse',
                'refine', 'optional', 'pipe', 'getTime', 'toISOString', 'stringify', 'randomInt', 'randomBytes', 'index', 'superRefine',
                'getElementById', 'strictObject']
# Words matched as "Object.name(".
OBJECT_TERMS = ['keys', 'values', 'entries', 'freeze']
# Words matched as a style property "name:".
PROP_TERMS = ['flex', 'flexDirection', 'alignItems', 'justifyContent', 'flexWrap', 'gap', 'padding', 'paddingHorizontal', 'paddingVertical',
              'margin', 'marginBottom', 'marginTop', 'borderRadius', 'borderWidth', 'borderColor', 'backgroundColor', 'color', 'fontSize',
              'fontWeight', 'minHeight', 'width', 'height', 'position', 'textAlign', 'opacity', 'resizeMode']
# Words matched as a JSX tag "<Name".
TAG_TERMS = ['View', 'Text', 'Pressable', 'ScrollView', 'FlatList', 'TextInput', 'Image', 'ActivityIndicator', 'RefreshControl',
             'KeyboardAvoidingView', 'SafeAreaView', 'Ionicons', 'NavigationContainer', 'StatusBar']
# Words matched with their own pattern.
SPECIAL = {
    'async': r'\basync\b', 'await': r'\bawait\b', 'Promise': r'\bPromise\b', 'String': r'\bString\(', 'Number': r'\bNumber\(',
    'Boolean': r'\bBoolean\(', 'Date': r'\bnew Date\b|\bDate\.', 'Set': r'\bnew Set\b', 'Map': r'\bnew Map\b', 'console': r'\bconsole\.',
    'process': r'\bprocess\.', 'env': r'process\.env', 'exports': r'module\.exports', 'require': r'\brequire\(', 'Error': r'\bnew Error\b|extends Error',
    'super': r'\bsuper\(', 'JSON': r'\bJSON\.', 'isArray': r'Array\.isArray', 'setTimeout': r'\bsetTimeout\(', 'clearTimeout': r'\bclearTimeout\(',
    'express': r'\bexpress\(', 'Router': r'\bRouter\(', 'helmet': r'\bhelmet\(', 'cors': r'\bcors\(', 'rateLimit': r'\brateLimit\(',
    'jwt': r'\bjwt\.', 'bcrypt': r'\bbcrypt\.', 'dotenv': r'\bdotenv\b', 'multer': r'\bmulter\(', 'z': r'\bz\.', 'mongoose': r'\bmongoose\.',
    'Schema': r'new Schema|\bSchema\(', 'model': r'\.model\(', 'ObjectId': r'ObjectId', 'useState': r'\buseState\(', 'useEffect': r'\buseEffect\(',
    'useCallback': r'\buseCallback\(', 'useMemo': r'\buseMemo\(', 'useRef': r'\buseRef\(', 'useContext': r'\buseContext\(',
    'createContext': r'\bcreateContext\(', 'Provider': r'\.Provider\b', 'children': r'\bchildren\b', 'key': r'\bkey=', 'ReactDOM': r'\bReactDOM\b',
    'createRoot': r'\bcreateRoot\(', 'Alert': r'\bAlert\.alert', 'StyleSheet': r'\bStyleSheet\.', 'Platform': r'\bPlatform\.', 'Linking': r'\bLinking\.',
    'onPress': r'\bonPress=', 'onChangeText': r'\bonChangeText=', 'accessibilityRole': r'\baccessibilityRole', 'accessibilityLabel': r'\baccessibilityLabel',
    'testID': r'\btestID=', 'createNativeStackNavigator': r'\bcreateNativeStackNavigator\(', 'createBottomTabNavigator': r'\bcreateBottomTabNavigator\(',
    'replace': None, 'params': r'\.params\b', 'SecureStore': r'\bSecureStore\.', 'ImagePicker': r'\bImagePicker\.', 'Constants': r'\bConstants\.',
    'registerRootComponent': r'\bregisterRootComponent\(', 'fetch': r'\bfetch\(', 'AbortController': r'\bnew AbortController',
    'localStorage': r'\blocalStorage\b', 'sessionStorage': r'\bsessionStorage\b', 'Chart': r'\bnew Chart\b', 'document': r'\bdocument\.',
}
TERM_RULES = []
for _t in METHOD_TERMS:
    TERM_RULES.append((_t, re.compile(r'\.' + _t + r'\(')))
for _t in OBJECT_TERMS:
    TERM_RULES.append((_t, re.compile(r'\bObject\.' + _t + r'\(')))
for _t in PROP_TERMS:
    TERM_RULES.append((_t, re.compile(r'(?<![\w.])' + _t + r'\s*:')))
for _t in TAG_TERMS:
    TERM_RULES.append((_t, re.compile(r'<' + _t + r'\b')))
for _t, _pat in SPECIAL.items():
    if _pat:
        TERM_RULES.append((_t, re.compile(_pat)))
TERM_RULES = [(t, r) for t, r in TERM_RULES if t in TERMS]


def strip_strings(code):
    """Remove the inside of quoted strings so that words in messages are not mistaken for code."""
    return re.sub(r"'(?:[^'\\\n]|\\.)*'|\"(?:[^\"\\\n]|\\.)*\"", "''", code)


def term_notes(code, seen, limit=2):
    """The glossary notes for words in this line that have not been explained yet in this file."""
    found = []
    flat = strip_strings(code)
    for key, rule in TERM_RULES:
        if key in seen:
            continue
        if rule.search(flat):
            seen.add(key)
            found.append(f'`{key}`: {TERMS[key]}')
            if len(found) >= limit:
                break
    return found


# ---------------------------------------------------------------------------------------------------
# analysis loading and dependencies
# ---------------------------------------------------------------------------------------------------
def load_analysis(path):
    """Read the JSON written by analyze.js."""
    with open(path, encoding='utf8') as fh:
        return json.load(fh)


def resolve_import(from_file, source, all_files):
    """Turn a relative import such as '../utils/labels' into the project file it means (or None)."""
    if not source or not source.startswith('.'):
        return None
    base = os.path.normpath(os.path.join(os.path.dirname(from_file), source))
    for suffix in ('', '.js', '.jsx', '/index.js', '/index.jsx'):
        cand = (base + suffix).replace('\\', '/')
        if cand in all_files:
            return cand
    return None


def dependency_maps(analysis, all_files):
    """For every file: the project files it loads, the packages it loads, and the project files that load it."""
    uses = {f: [] for f in all_files}
    packages = {f: [] for f in all_files}
    used_by = {f: [] for f in all_files}
    for f, fa in analysis.items():
        for imp in fa['imports']:
            target = resolve_import(f, imp['source'], all_files)
            if target:
                if target not in uses[f]:
                    uses[f].append(target)
                if f not in used_by[target]:
                    used_by[target].append(f)
            elif imp['source'] and not imp['source'].startswith('.'):
                if imp['source'] not in packages[f]:
                    packages[f].append(imp['source'])
    # The stylesheets imported by main.jsx are not in the analysis but are project files.
    return uses, packages, used_by


# ---------------------------------------------------------------------------------------------------
# JavaScript / JSX rows
# ---------------------------------------------------------------------------------------------------
PUNCT_ONLY = re.compile(r'^[\s\)\]\}\(\[\{;,:`]*$')


def fallback_note(text, line_no, stmt_start):
    """Words for a line that the syntax-tree notes did not describe."""
    s = text.strip()
    if s in (') : (', '): (', ') :  ('):
        return 'The "otherwise" part of the conditional that began on line {}: what follows is used when the condition is false.'.format(stmt_start or '?')
    if re.match(r'^\)\s*:\s*null\)?\}?$', s):
        return 'Ends the conditional: when the condition is false nothing is drawn (null).'
    if s in ('<>', '</>'):
        return 'A fragment: an invisible wrapper that lets a component return several siblings without an extra box.'
    if s == 'else {' or s.startswith('} else {') or s == '} else':
        return 'The else branch: it runs when the condition of the if above was false.'
    if s.startswith('.'):
        return 'Continues the chain of calls from the line above: each `.name()` works on the result of the previous one.'
    if PUNCT_ONLY.match(s):
        return 'Closes or separates brackets of the statement that began on line {}.'.format(stmt_start or '?') if stmt_start else 'Closes or separates brackets opened on an earlier line.'
    if s.startswith('case ') or s.startswith('default:'):
        return 'A branch of the switch above.'
    if re.match(r'^[A-Za-z0-9_$\'"]+\s*[:,]', s):
        return 'Continues the value that began on line {} (one more entry of a list or object).'.format(stmt_start or '?') if stmt_start else 'One more entry of a list or object.'
    if stmt_start and stmt_start != line_no:
        return f'Continues the statement that began on line {stmt_start}.'
    return 'Part of the surrounding statement.'


def js_rows(fa, code_chars=44):
    """Rows (line number, code html, explanation html) for one analysed JavaScript or JSX file."""
    rows = []
    seen_terms = set()
    pending = []
    for ln in fa['lines']:
        if ln['blank']:
            pending = []
            continue
        if ln['comment']:
            pending.append((ln['n'], ln['commentText']))
            continue
        parts = []
        if pending:
            first = pending[0][0]
            text = ' '.join(t for _, t in pending if t)
            parts.append(f'<font color="#27346A"><b>Comment (line {first}):</b></font> <i>{inline(text)}</i>')
        if ln['trailing']:
            parts.append(f'<font color="#27346A"><b>Trailing comment:</b></font> <i>{inline(ln["trailing"])}</i>')
        notes = list(ln['notes']) + list(ln['closers'])
        if not notes and not any(True for _ in []):
            notes = [fallback_note(ln['text'], ln['n'], ln['stmtStart'])]
        body = ' '.join(inline(n) for n in notes)
        terms = term_notes(ln['text'], seen_terms)
        if terms:
            body += ' ' + ' '.join(f'<font color="#6B7280">{inline(t)}</font>' for t in terms)
        parts.append(body)
        rows.append((ln['n'], code_html(ln['text'], code_chars), '<br/>'.join(parts)))
        pending = []
    return rows


# ---------------------------------------------------------------------------------------------------
# CSS rows
# ---------------------------------------------------------------------------------------------------
CSS_PROPS = {
    'color': 'the colour of the text', 'display': 'how the element takes part in the layout (flex and grid arrange children; block and inline are the normal flow)',
    'padding': 'space inside the element, between its edge and its content', 'background': 'the background (colour or image) of the element',
    'margin': 'space outside the element, separating it from its neighbours', 'font-size': 'the size of the text', 'gap': 'space between the children of a flex or grid layout',
    'margin-bottom': 'space outside, below the element', 'width': 'how wide the element is', 'align-items': 'positions children across the main direction of a flex layout',
    'border-radius': 'rounds the corners', 'justify-content': 'positions children along the main direction of a flex layout', 'font-weight': 'how thick the text is (bold)',
    'text-align': 'aligns text left, centre or right', 'max-width': 'the widest the element may become', 'grid-template-columns': 'defines the columns of a grid layout',
    'font': 'sets font style, size and family in one line', 'cursor': 'the mouse pointer shown over the element', 'border-bottom': 'a line under the element',
    'min-width': 'the narrowest the element may become', 'margin-top': 'space outside, above the element', 'height': 'how tall the element is',
    'flex-wrap': 'lets flex children continue on a new line when they do not fit', 'flex-direction': 'chooses row or column for the children of a flex layout',
    'flex': 'how much of the free space the element takes inside a flex layout', 'position': 'how the element is positioned (fixed, sticky, absolute ...)',
    'opacity': 'how see-through the element is', 'object-fit': 'how a picture is fitted into its box', 'min-height': 'the shortest the element may become',
    'line-height': 'the height of each line of text', 'letter-spacing': 'extra space between letters', 'flex-shrink': 'whether the element may shrink in a flex layout',
    'z-index': 'which element is drawn on top when they overlap', 'white-space': 'how spaces and line breaks in the text are treated',
    'vertical-align': 'vertical alignment of inline content', 'text-transform': 'changes the letter case of the text (for example capitals)',
    'text-decoration': 'underline or other decoration of text', 'overflow-y': 'what happens when content is too tall (scroll, clip ...)',
    'overflow-x': 'what happens when content is too wide', 'overflow-wrap': 'allows long words to break so they do not overflow',
    'outline-offset': 'the gap between an element and its focus outline', 'outline-color': 'the colour of the focus outline', 'outline': 'the focus outline drawn around the element',
    'inset': 'sets top, right, bottom and left together', 'font-family': 'the typeface of the text', 'box-sizing': 'whether width includes padding and border',
    'border-color': 'the colour of the border', 'border-collapse': 'whether table cell borders merge', 'border': 'the line around the element',
}


def css_selector_note(sel):
    """Words for a CSS selector line (without the brace)."""
    s = sel.strip()
    if s == ':root':
        return 'The root of the page. Variables written here (names starting with `--`) can be used by every rule in the stylesheet.'
    if s.startswith('@media'):
        return f'A responsive rule: everything inside applies only when the window matches `{s[6:].strip()}`.'
    if s == '*':
        return 'Applies to every element on the page.'
    if ',' in s:
        return 'One rule shared by several selectors: ' + ', '.join(f'`{x.strip()}`' for x in s.split(',')) + '.'
    if ':hover' in s:
        return f'Applies to `{s.split(":")[0]}` only while the mouse is over it.'
    if ':focus-visible' in s:
        return 'Applies to elements that have keyboard focus (so keyboard users can see where they are).'
    if ':disabled' in s:
        return f'Applies to `{s.split(":")[0]}` when it is switched off (disabled).'
    if ':first-child' in s or ':last-child' in s:
        return f'Applies to `{s}`: only the first or last child among its siblings.'
    if ' > ' in s:
        return f'Applies to `{s.split(">")[1].strip()}` only when it is a direct child of `{s.split(">")[0].strip()}`.'
    if ' ' in s:
        return f'Applies to `{s.split()[-1]}` only when it is inside `{" ".join(s.split()[:-1])}`.'
    if s.startswith('.'):
        return f'Applies to every element whose class is `{s[1:]}`.'
    return f'Applies to every `<{s}>` element.'


def css_value_note(prop, value):
    """A short hint about a CSS value."""
    m = re.search(r'var\((--[\w-]+)\)', value)
    if m:
        return f'The value comes from the variable `{m.group(1)}`, defined in variables.css.'
    if prop.startswith('--'):
        return f'Defines the variable `{prop}`; other rules read it with `var({prop})`.'
    if value.strip() == 'flex':
        return 'A flex layout: children sit in a row (or column) and share space.'
    if value.strip() == 'grid':
        return 'A grid layout: children sit in rows and columns.'
    return ''


def css_rows(path, code_chars=44):
    """Rows for a stylesheet."""
    rows = []
    stack = []
    pending = []
    in_block_comment = False
    lines = open(os.path.join(ROOT, path), encoding='utf8').read().split('\n')
    for i, raw in enumerate(lines, start=1):
        s = raw.strip()
        if not s:
            pending = []
            continue
        if in_block_comment or s.startswith('/*'):
            text = re.sub(r'^/\*+\s?|\s*\*/$', '', s)
            pending.append((i, text))
            in_block_comment = not s.endswith('*/')
            continue
        parts = []
        if pending:
            parts.append(f'<font color="#27346A"><b>Comment (line {pending[0][0]}):</b></font> <i>{inline(" ".join(t for _, t in pending if t))}</i>')
        if s.endswith('{'):
            parts.append(inline(css_selector_note(s[:-1])))
            stack.append((i, s[:-1].strip()))
        elif s == '}':
            start = stack.pop() if stack else (None, '')
            parts.append(inline(f'Ends the rule `{start[1]}` that began on line {start[0]}.'))
        elif ':' in s and s.endswith(';'):
            prop, value = s[:-1].split(':', 1)
            prop = prop.strip()
            note = CSS_PROPS.get(prop)
            if prop.startswith('--'):
                note = 'a variable (a reusable value)'
            text = f'Sets `{prop}` ({note or "a style property"}) to `{value.strip()}`.'
            hint = css_value_note(prop, value)
            parts.append(inline(text + (' ' + hint if hint else '')))
        else:
            parts.append(inline('Continues the declaration above.'))
        rows.append((i, code_html(raw, code_chars), '<br/>'.join(parts)))
        pending = []
    return rows


# ---------------------------------------------------------------------------------------------------
# HTML rows
# ---------------------------------------------------------------------------------------------------
HTML_NOTES = [
    (r'<!doctype html>', 'Tells the browser this is a modern HTML5 page.'),
    (r'<html lang', 'The root element of the page; `lang="en"` says the text is English (helps screen readers).'),
    (r'<head>', 'Starts the head: information about the page that is not shown in the window.'),
    (r'<meta charset', 'Says the file is UTF-8 text so every character displays correctly.'),
    (r'<meta name="viewport"', 'Makes the page fit the width of the device screen instead of a zoomed-out desktop view.'),
    (r'<meta name="theme-color"', 'The colour some browsers use for their address bar (the FINDIT purple).'),
    (r'<title>', 'The title shown on the browser tab.'),
    (r'</head>', 'Ends the head.'),
    (r'<body>', 'Starts the body: what is shown in the window.'),
    (r'<div id="root">', 'An empty box. React fills it with the whole dashboard (see main.jsx).'),
    (r'<script type="module"', 'Loads main.jsx as a module: the first JavaScript that runs, which starts React.'),
    (r'</body>', 'Ends the body.'),
    (r'</html>', 'Ends the page.'),
]


def html_rows(path, code_chars=44):
    """Rows for the small HTML file."""
    rows = []
    for i, raw in enumerate(open(os.path.join(ROOT, path), encoding='utf8').read().split('\n'), start=1):
        if not raw.strip():
            continue
        note = next((n for pat, n in HTML_NOTES if re.search(pat, raw)), 'Part of the page structure.')
        rows.append((i, code_html(raw, code_chars), inline(note)))
    return rows


# ---------------------------------------------------------------------------------------------------
# assembling one file's section
# ---------------------------------------------------------------------------------------------------
COL_LINE, COL_CODE = 27, 205
COL_EXPL = CONTENT_W - COL_LINE - COL_CODE
CODE_CHARS = int((COL_CODE - 9) / (7.0 * 0.602))


def count_lines(path):
    """Total lines and real code lines (not blank, not comment-only) of a non-JS file."""
    lines = open(os.path.join(ROOT, path), encoding='utf8').read().split('\n')
    code = [l for l in lines if l.strip() and not l.strip().startswith(('/*', '*', '//'))]
    return len(lines), len(code)


def comment_above(fa, line_no):
    """The plain-English comment written directly above a line, or ''."""
    out = []
    i = line_no - 2
    lines = fa['lines']
    while i >= 0 and lines[i]['comment']:
        out.insert(0, lines[i]['commentText'])
        i -= 1
    return ' '.join(t for t in out if t)


def file_section(path, fa, notes, uses, packages, used_by, owner_of, area_titles):
    """The flowables for one source file: heading, facts, functions, and the line-by-line table."""
    flow = []
    is_js = fa is not None
    if is_js:
        total = fa['lineCount']
        code_lines = sum(1 for l in fa['lines'] if not l['blank'] and not l['comment'])
    else:
        total, code_lines = count_lines(path)
    flow.append(H(f'File: {path}', 1))
    purpose = notes.get('purpose', '')
    facts = [
        ['Purpose', Pi(purpose, 'cell')],
        ['Size', Pi(f'{total} lines in the file, {code_lines} of them code (the rest are comments and blank lines).', 'cell')],
    ]
    if is_js and fa['lines']:
        header = []
        for l in fa['lines']:
            if l['comment']:
                header.append(l['commentText'])
            else:
                break
        if header:
            facts.append(['What the file says about itself', Paragraph('<i>' + esc(' '.join(t for t in header if t)) + '</i>', STYLES['cell'])])
    if uses.get(path) or packages.get(path):
        parts = []
        for u in uses.get(path, []):
            parts.append(f'`{u}` (Area {owner_of(u)})' if owner_of(u) else f'`{u}`')
        for p in packages.get(path, []):
            parts.append(f'package `{p}`')
        facts.append(['It loads', Pi('; '.join(parts), 'cell')])
    if used_by.get(path):
        facts.append(['Loaded by', Pi('; '.join(f'`{u}`' + (f' (Area {owner_of(u)})' if owner_of(u) else '') for u in used_by[path]), 'cell')])
    if is_js and fa['exports']:
        facts.append(['It exports', Pi(', '.join(f'`{e["name"]}`' for e in fa['exports']), 'cell')])
    flow.append(make_table([[Paragraph(f'<b>{a}</b>', STYLES['cell']), b] for a, b in facts], [96, CONTENT_W - 96], header=False))
    flow.append(Spacer(1, 5))
    for extra in notes.get('notes', []):
        flow.append(Pi(extra, 'small'))
    if is_js and fa['functions']:
        rows = [['Function / component', 'Kind', 'Parameters', 'Lines', 'What it does (from the source comment)']]
        for fn in sorted(fa['functions'], key=lambda f: f['startLine']):
            rows.append([Paragraph(f'<font name="Mono" size="7.6">{esc(fn["name"])}</font>', STYLES['cell']), fn['kind'] + (' (async)' if fn['async'] else ''),
                         Paragraph(f'<font name="Mono" size="7">{esc(fn["params"][:60])}</font>', STYLES['cell']), f'{fn["startLine"]}–{fn["endLine"]}',
                         comment_above(fa, fn['startLine']) or 'See the line-by-line table below.'])
        flow.append(make_table(rows, [112, 52, 100, 38, CONTENT_W - 302], zebra=True))
        flow.append(Spacer(1, 6))
    if is_js:
        rows = js_rows(fa, CODE_CHARS)
    elif path.endswith('.css'):
        rows = css_rows(path, CODE_CHARS)
    else:
        rows = html_rows(path, CODE_CHARS)
    flow.append(CondPageBreak(120))
    flow.append(P('<b>Line-by-line explanation</b>', 'h4'))
    table_rows = [[Paragraph('Line', STYLES['cellh']), Paragraph('Actual code', STYLES['cellh']), Paragraph('What it does and why', STYLES['cellh'])]]
    for n, code, expl in rows:
        table_rows.append([Paragraph(f'<font color="#6B7280">{n}</font>', STYLES['code']), Paragraph(code, STYLES['code']), Paragraph(expl, STYLES['expl'])])
    from reportlab.platypus import LongTable, TableStyle
    t = LongTable(table_rows, colWidths=[COL_LINE, COL_CODE, COL_EXPL], repeatRows=1)
    t.setStyle(TableStyle([
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('BACKGROUND', (0, 0), (-1, 0), LIGHT), ('LINEBELOW', (0, 0), (-1, 0), 0.8, INDIGO),
        ('BACKGROUND', (1, 1), (1, -1), colors_code_bg()),
        ('LINEBELOW', (0, 1), (-1, -1), 0.3, RULE),
        ('LEFTPADDING', (0, 0), (-1, -1), 3.5), ('RIGHTPADDING', (0, 0), (-1, -1), 3.5),
        ('TOPPADDING', (0, 0), (-1, -1), 2.6), ('BOTTOMPADDING', (0, 0), (-1, -1), 2.6),
    ]))
    flow.append(t)
    flow.append(Spacer(1, 6))
    return flow, rows


def colors_code_bg():
    """The very light grey behind code cells."""
    from reportlab.lib import colors
    return colors.HexColor('#F6F7F9')
