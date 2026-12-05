"""Questions and answers that are built from the real code of a student's files.

Each answer is made only from facts in the files themselves: the plain-English comment written above the code,
the syntax-tree analysis, and which files load which. Nothing here is invented.
"""
import re

from linetable import comment_above


def _usage_lines(fa, name, skip_line):
    """Lines (other than its declaration) where a name is used in the same file."""
    hits = []
    rx = re.compile(r'(?<![\w$.])' + re.escape(name) + r'(?![\w$])')
    for ln in fa['lines']:
        if ln['comment'] or ln['blank'] or ln['n'] == skip_line:
            continue
        if rx.search(ln['text']):
            hits.append(ln['n'])
    return hits


def _lines_text(nums, limit=4):
    """Write a short list of line numbers."""
    nums = nums[:limit]
    return ', '.join(str(n) for n in nums)


def auto_questions(files, analysis, used_by, uses):
    """Return a list of (category, question, answer) for a student's files."""
    out = []
    # --- B: what does this function do (largest functions with a comment)
    funcs = []
    for path in files:
        fa = analysis.get(path)
        if not fa:
            continue
        for fn in fa['functions']:
            span = fn['endLine'] - fn['startLine']
            c = comment_above(fa, fn['startLine'])
            if c and span >= 6 and fn['kind'] != 'constructor':
                funcs.append((span, path, fn, c, fa))
    funcs.sort(key=lambda t: -t[0])
    for span, path, fn, c, fa in funcs[:7]:
        calls = _usage_lines(fa, fn['name'], fn['startLine'])
        where = f' Inside this file it is used on line(s) {_lines_text(calls)}.' if calls else ''
        out.append(('B. Code understanding',
                    f'In `{path}`, what does `{fn["name"]}` (lines {fn["startLine"]}–{fn["endLine"]}) do?',
                    f'The comment written above it in the code says: "{c}" It is {"an async " if fn["async"] else "a "}{fn["kind"]} that takes ({fn["params"] or "no parameters"}) and its body runs from line {fn["startLine"]} to line {fn["endLine"]}.{where}'))
    # --- B: why does this file import that
    shown = 0
    for path in files:
        fa = analysis.get(path)
        if not fa or shown >= 5:
            continue
        for imp in fa['imports']:
            if not imp['names']:
                continue
            c = comment_above(fa, imp['line'])
            if not c or imp['source'].startswith('react') and len(imp['names']) == 1 and imp['names'][0] in ('React',):
                continue
            nm = imp['names'][0]
            uses_ln = _usage_lines(fa, nm, imp['line'])
            if not uses_ln:
                continue
            out.append(('B. Code understanding',
                        f'Why does `{path}` load `{nm}` from "{imp["source"]}" (line {imp["line"]})?',
                        f'The comment above the line says: "{c}" The name `{nm}` is then used on line(s) {_lines_text(uses_ln)}. Without this line, those lines would fail because `{nm}` would not exist in this file.'))
            shown += 1
            break
    # --- B: state
    shown = 0
    for path in files:
        fa = analysis.get(path)
        if not fa or shown >= 3:
            continue
        for st in fa['states']:
            c = comment_above(fa, st['line'])
            m = re.match(r'\[(\w+),\s*(\w+)\]', st['text'].replace('const ', '').strip())
            if not c or not m:
                continue
            out.append(('B. Code understanding',
                        f'In `{path}` line {st["line"]}: what does `{m.group(1)}` hold and what happens when `{m.group(2)}` is called?',
                        f'The comment says: "{c}" `{m.group(1)}` is the current value kept in the component\'s memory; `{m.group(2)}` replaces it. When `{m.group(2)}` is called React stores the new value and draws the component again, so every place that shows `{m.group(1)}` updates. `{m.group(1)}` is used on line(s) {_lines_text(_usage_lines(fa, m.group(1), st["line"]))}.'))
            shown += 1
            break
    # --- F: what if a shared export disappeared
    shown = 0
    for path in files:
        fa = analysis.get(path)
        if not fa or shown >= 4 or not used_by.get(path):
            continue
        if not fa['exports'] and not any(l['text'].startswith('module.exports') for l in fa['lines']):
            continue
        users = used_by[path]
        out.append(('F. What-if',
                    f'What would happen if `{path}` stopped providing what it exports?',
                    f'{len(users)} file(s) load it: {", ".join("`" + u + "`" for u in users[:5])}{" and others" if len(users) > 5 else ""}. Each of them uses the exported values by name, so when the file is loaded those names would be missing: calling one would throw "is not a function" (or "undefined") and the part of the app that needs it would stop working. This is why the six areas must agree on the names a file exports.'))
        shown += 1
    # --- C: try / catch
    shown = 0
    for path in files:
        fa = analysis.get(path)
        if not fa or shown >= 3:
            continue
        for ln in fa['lines']:
            if ln['text'].strip() == 'try {':
                c = comment_above(fa, ln['n'])
                if not c:
                    continue
                catch_line = next((m for m in fa['lines'][ln['n']:] if re.match(r'\s*\} catch', m['text'])), None)
                cc = comment_above(fa, catch_line['n']) if catch_line else ''
                out.append(('C. Technical concepts',
                            f'What is the try/catch that starts at line {ln["n"]} of `{path}` protecting against?',
                            f'The comment above it says: "{c}" Anything inside the try block that fails by throwing an error jumps straight to the catch block{" (line " + str(catch_line["n"]) + ")" if catch_line else ""} instead of crashing the program.{(" The code in the catch block is described as: " + chr(34) + cc + chr(34)) if cc else ""}'))
                shown += 1
                break
    return out
