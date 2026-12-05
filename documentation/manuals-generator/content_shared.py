"""Text and diagrams shared by all six manuals."""
from reportlab.graphics.shapes import Drawing, Rect, String, Circle
from pdfstyle import (INDIGO, CHARCOAL, MUTED, RULE, WHITE, LIGHT, SOFT_INDIGO, CONTENT_W, _box, _arrow, flow_diagram)

INTRO = [
    '**FINDIT** (tagline: Find. Report. Reclaim.) is a Smart Campus Lost & Found system built by group INDIGO. A student who loses something reports it; a student who finds something reports that; everyone can search the active reports; the owner of a lost item can claim a found item by describing private details only the real owner would know; an administrator compares the claim with what the finder privately recorded and approves or rejects it.',
    'The system has **three parts** that share one set of rules: a phone app for students (React Native with Expo, run in Expo Go on an Android phone), a server with a REST API (Node.js, Express, MongoDB through Mongoose), and a small administrator dashboard (React with Vite, shown in a web browser). Pictures are stored on the free Cloudinary service, uploaded through the server so the Cloudinary secret never leaves it.',
    '**What is built and what is not.** Built: accounts and login, lost and found reports with private details, browsing and keyword search, photos, the phone app, the administrator dashboard (overview, reports, users, claims), a small version of claiming (a person claims a found item with an explanation and private proof, an administrator approves or rejects it), and demonstration data. Not built (and not described in this manual as working): automatic matching, notifications, the handover/recovery step after an approval, and the audit log. The project documents these limits in documentation/IMPLEMENTATION_STATUS.md.',
    '**What has been checked.** The automated tests (581 server tests with a real throwaway MongoDB, 453 phone-app tests, 53 dashboard tests) and a real-browser run were done in a cloud container. On the owner\'s laptop and phone, sign-in, photo upload and the dashboard have been reported to work; the claim screens and the newest features have not yet been tried on a phone, so this manual does not claim they are proven there.',
]

HOW_TO_READ = [
    'Every source file that belongs to your area has its own section in chapter 7. A section starts with the file\'s purpose, what it loads, which files load it, and its functions. Then comes the **line-by-line table**.',
    'The table has three columns. **Line** is the real line number in the file. **Actual code** is the line exactly as it is in the file (long lines are wrapped; a small `↳` shows a wrapped continuation). **What it does and why** explains the line.',
    'The first thing in the explanation, when there is one, is the **source comment**: the plain-English sentence written in the code directly above the statement. These comments were written for the group so the code can be read and explained. After it come notes built from the real structure of the code (what is declared, what is called, what is returned, which block closes) and short definitions of technical words the first time they appear in a file.',
    'Blank lines and comment-only lines are not rows of their own: blank lines only separate sections for readability, and each comment is shown with the statement it describes. Because the comment lines are not rows, you will sometimes see gaps in the line numbers.',
    'Where a file needs more than the line notes can give, the section has extra paragraphs (decisions, rules, privacy points) above the table. Chapter 18 turns all of this into questions an examiner is likely to ask.',
]


def architecture_diagram(own_area):
    """The whole system, with a badge for each of the six areas; the student's own badges are filled."""
    w, h = CONTENT_W, 276
    d = Drawing(w, h)
    def badge(x, y, n):
        mine = n == own_area
        d.add(Circle(x, y, 6.2, fillColor=INDIGO if mine else WHITE, strokeColor=INDIGO if mine else MUTED, strokeWidth=0.8))
        d.add(String(x, y - 2.8, str(n), fontName='Body-Bold', fontSize=7.6, fillColor=WHITE if mine else MUTED, textAnchor='middle'))
    def badges(x, y, nums):
        for i, n in enumerate(nums):
            badge(x + i * 15, y, n)
    # Front ends (top)
    _box(d, 6, 214, 205, 54, ['Phone app (Expo Go)', 'React Native, JavaScript', 'screens, navigation, request client'], fill=WHITE)
    _box(d, w - 211, 214, 205, 54, ['Admin dashboard (browser)', 'React + Vite + Chart.js', 'pages, request client, styles'], fill=WHITE)
    badges(16, 207, [2, 4, 5, 6])
    badges(w - 201, 207, [2, 5, 6])
    # API (middle)
    _box(d, 6, 96, w - 12, 82, ['Server: Node.js + Express  (REST API under /api/v1)', 'start-up and settings  →  security headers, CORS, rate limit  →  JSON parsing  →  routes', 'validation (Zod)  →  login check  →  controller  →  service (the rules)  →  model', 'one error handler turns every failure into a clean JSON reply'], fill=SOFT_INDIGO, size=8)
    badges(16, 89, [1, 2, 3, 5])
    # Stores (bottom)
    _box(d, 6, 20, 210, 44, ['MongoDB Atlas (Mongoose)', 'users, items (reports), claims'], fill=WHITE)
    _box(d, w - 216, 20, 210, 44, ['Cloudinary (free plan)', 'stores report photos'], fill=WHITE)
    badges(16, 13, [1, 2, 3, 5])
    badges(w - 206, 13, [3])
    # Arrows and labels
    _arrow(d, 108, 214, 108, 178)
    _arrow(d, w - 108, 214, w - 108, 178)
    _arrow(d, 108, 96, 108, 64)
    _arrow(d, w - 108, 96, w - 108, 64)
    d.add(String(116, 192, 'HTTPS + JSON', fontName='Body', fontSize=7, fillColor=MUTED))
    d.add(String(w - 100, 192, 'HTTPS + JSON', fontName='Body', fontSize=7, fillColor=MUTED))
    d.add(String(116, 76, 'queries', fontName='Body', fontSize=7, fillColor=MUTED))
    d.add(String(w - 100, 76, 'photo upload', fontName='Body', fontSize=7, fillColor=MUTED))
    return d


# The journey of one found item through the six areas: (title, second line, owning area).
JOURNEY = [
    ('1. The server starts', 'settings, database, pipeline', 1),
    ('2. A student signs in', 'phone screens + login rules', 2),
    ('3. The app draws itself', 'navigation, colours, parts', 6),
    ('4. A found item is reported', 'phone form + photo picker', 4),
    ('5. The server stores it', 'rules, photo upload, privacy', 3),
    ('6. Others search and look', 'phone search + server filter', 4),
    ('7. The owner sends a claim', 'claim form + claim rules', 5),
    ('8. An administrator signs in', 'dashboard frame + overview', 6),
    ('9. The claim is decided', 'dashboard claims page', 5),
]

JOURNEY_NOTES = [
    '**1 to 2.** Once the server is listening (Area 1), a student can create an account or sign in. The phone screens send the email and password to `/api/v1/auth/...`; the server checks them and replies with a token (Area 2).',
    '**2 to 3.** The token is kept by the phone and the shared navigation (Area 6) decides which screens to show: the login stack for a signed-out person, the main tabs for a signed-in one.',
    '**3 to 4.** From the tabs the student opens the report form (Area 4) and fills in what, where, when, private details and an optional photo.',
    '**4 to 5.** The form sends the report and the photo to the server. Validation, ownership, status rules, privacy and Cloudinary upload happen on the server (Area 3), supported by the request pipeline of Area 1 and the login check of Area 2.',
    '**5 to 6.** Another student searches or browses. The phone screens (Area 4) ask the server, which filters and returns only public fields (Area 3).',
    '**6 to 7.** If the item is theirs, the student opens the claim screen (Area 5) and sends an explanation and private proof, which the claim service stores.',
    '**7 to 8.** An administrator signs in to the dashboard. The dashboard\'s frame, styles and overview come from Area 6; the sign-in and token handling come from Area 2.',
    '**8 to 9.** The administrator opens the Claims page (Area 5), compares the claim with the finder\'s private record and approves or rejects it. The server enforces the rules; the dashboard only shows the buttons.',
]


def journey_diagram(own_area):
    """The nine steps of one found item; steps owned by `own_area` are filled in indigo."""
    steps = [[t, s, f'Area {a}'] for t, s, a in JOURNEY]
    hot = [i for i, (_, _, a) in enumerate(JOURNEY) if a == own_area]
    return flow_diagram(steps, hot, per_row=3, box_w=150, box_h=48, gap_x=22, gap_y=24)
