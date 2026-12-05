# Study-manual generator

This folder holds the small program that produced the six PDF study manuals in [`../../PROJECT_DOCUMENTATION_PDFS/`](../../PROJECT_DOCUMENTATION_PDFS/) (one for each member of group INDIGO). It is **documentation tooling**, not part of the app, the server or the dashboard, and nothing in `backend/`, `mobile-app/` or `admin-dashboard/` depends on it.

## What it does, in plain English

1. `analyze.js` reads the real source files listed in `build_files.txt` (153 files), builds a syntax tree of each one with Babel (the parser that ships with the phone app's packages) and writes the facts to a temporary JSON file: every function, import, export, state variable and statement, with real line numbers.
2. `build_manuals.py` reads that JSON together with the source files themselves and the hand-written teaching text in `content_area1.py` … `content_area6.py`, and lays out one PDF per member with ReportLab.
3. Every code line printed in a manual is **read from the file at build time**, so the line numbers always match the repository. If a source file changes, run the generator again and the numbers follow.

## The pieces

| File | Purpose |
|---|---|
| `ownership.py` | Which area (1 to 6) owns each file. The division is one place, so the six manuals can never claim the same file twice or miss one |
| `members.py` | The six members' names, matriculation numbers, areas and PDF file names |
| `build_files.txt` | The 153 source files the manuals cover (application code, scripts, styles and `index.html`; the tests are not documented line by line) |
| `analyze.js` | Syntax-tree analysis of those files (comments inside a statement are left out of the notes) |
| `linetable.py` | Builds the per-file sections: purpose box, dependency table, function table and the line-by-line table |
| `concepts.py` | The glossary of programming terms and the short "concept" boxes |
| `content_shared.py` | Text and diagrams shared by all six manuals |
| `content_area1.py` … `content_area6.py` | The hand-written text for each area: workflows, decisions, examples to memorise, code-tracing exercises, questions and answers |
| `autoqa.py` | Generates extra practice questions from the real code |
| `pdfstyle.py` | Fonts, colours (indigo `#27346A`, charcoal `#242832`, light grey `#F2F4F7`), page layout, tables and diagrams |
| `build_manuals.py` | The entry point |

## How to run it again

It needs Python 3 with `reportlab`, Node.js, the Liberation Sans and DejaVu Sans Mono fonts (paths are set in `pdfstyle.py`), and the phone app's packages installed (`npm ci` inside `mobile-app`), because `analyze.js` borrows the Babel parser from there.

```bash
python3 build_manuals.py          # all six manuals
python3 build_manuals.py 3 5      # only members 3 and 5
```

The PDFs are written to `PROJECT_DOCUMENTATION_PDFS/`. The temporary analysis file goes to the system temp folder (set `MANUAL_SCRATCH` to choose another).

## Limits worth knowing

- The line-by-line tables show one row per **statement**. The comment lines above a statement are merged into that row's explanation, so blank and comment-only lines do not get rows of their own.
- Each explanation combines the code's own comment, notes derived from the syntax tree, and short glossary notes the first time a term appears. It is generated text plus hand-written text, not a hand-written explanation of every line.
- The test files are not documented line by line (they are listed and explained as a group).
- The six manuals are balanced by file count, line count and responsibility, but they are not identical in size (16 to 38 files, 1057 to 1431 code lines).
