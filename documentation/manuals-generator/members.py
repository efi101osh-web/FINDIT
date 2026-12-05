"""The six group members (spellings and matric numbers exactly as given) and the six areas."""

GROUP = 'INDIGO'
PROJECT_TITLE = 'FINDIT: Smart Campus Lost & Found Management System'

MEMBERS = [
    {'index': 1, 'name': 'Collins Samuel Felix', 'matric': '24/0470', 'file': '01_Collins_Samuel_Felix_24-0470.pdf', 'area': 1},
    {'index': 2, 'name': 'Ahubaluezeama Chiemelie David', 'matric': '24/1051', 'file': '02_Ahubaluezeama_Chiemelie_David_24-1051.pdf', 'area': 2},
    {'index': 3, 'name': 'Akinsanya Pius Omowunmi', 'matric': '24/1633', 'file': '03_Akinsanya_Pius_Omowunmi_24-1633.pdf', 'area': 3},
    {'index': 4, 'name': 'Ajiroba Pelumi Marvellous', 'matric': '24/0392', 'file': '04_Ajiroba_Pelumi_Marvellous_24-0392.pdf', 'area': 4},
    {'index': 5, 'name': 'Anumba Chike David', 'matric': '24/0744', 'file': '05_Anumba_Chike_David_24-0744.pdf', 'area': 5},
    {'index': 6, 'name': 'Omoogun Efioshomoshi Ajayi', 'matric': '24/2336', 'file': '06_Omoogun_Efioshomoshi_Ajayi_24-2336.pdf', 'area': 6},
]

AREA_TITLES = {
    1: 'Backend platform and request pipeline',
    2: 'Accounts and security',
    3: 'Reports, search and photos (server side)',
    4: 'Reports on the phone',
    5: 'Claims and administration',
    6: 'Front-end foundations',
}

AREA_ONE_LINE = {
    1: 'How the server starts, reads its settings, connects to the database, and what every request passes through (security headers, limits, parsing, errors). Also the project scripts and the demo data.',
    2: 'Sign-up, login, tokens and passwords on the server, and the phone screens and request client that use them; roles and permission checks; the dashboard sign-in.',
    3: 'The stored report, the rules for creating, editing, closing and searching reports, the campus places, photo upload to Cloudinary, and what each reply is allowed to reveal.',
    4: 'The phone screens where people browse, search, view, report, edit and manage their reports, and the form components and hooks they are built from.',
    5: 'Claiming a found item: the claim rules on the server, the administrator routes, the phone claim screens, and the dashboard pages where administrators decide claims and manage reports and users.',
    6: 'How both front ends start and look: the phone app\'s entry point, navigation, colours and shared components, and the dashboard\'s entry point, layout, overview page and stylesheet.',
}
