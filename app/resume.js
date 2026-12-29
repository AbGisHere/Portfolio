import { SITE } from './site';

/**
 * The owner's résumé (2026-12-24, from their own LaTeX), read by the OS's
 * About app and by the two PDFs it downloads, this one and a condensed page
 * (scripts/resume-pdf.mjs; run `npm run resume-pdf` after an edit, the unit
 * tests fail when they're stale).
 * Public facts only, as in site.js: never the phone number, the personal
 * address or the personal email. Every bullet opens with a verb, and none
 * claims more than the owner's résumé does.
 *
 * A section holds entries: { title, aside, line, links, bullets, url or site }.
 * `named`: a section whose titles are things built, set in gold; the ones
 * that open something are underlined too.
 * `tech`: which of RESUME_SKILLS it's built with, from its own repo; picking a skill
 * in the app lights up what has it.
 * A link is { label, url }, or { label, site } for a project in the Browser.
 *
 * For the condensed page (`condensed`, below): `short` replaces the bullets;
 * `note` moves the entry to the "Also built" line; an entry down to one
 * bullet runs on from its title.
 */
export const RESUME = {
  name: SITE.name,
  role: `${SITE.role} from ${SITE.home.city}, studying at ${SITE.education.schoolShort}`,
  email: SITE.email,
  // On the PDFs alone: in the app, the reader is already here. Written out, as SITE.url is localhost on a dev machine.
  site: { text: 'abgupta.me', url: 'https://abgupta.me' },
  links: [
    { label: 'GitHub', text: 'github.com/AbGisHere', url: SITE.github },
    { label: 'LinkedIn', text: 'linkedin.com/in/abhinav-gupta', url: SITE.linkedin },
  ],
  sections: [
    {
      id: 'education',
      title: 'Education',
      entries: [
        {
          title: 'Vellore Institute of Technology (VIT)',
          aside: 'Expected 2029',
          line: 'B.Tech in Computer Science and Engineering, Vellore',
        },
      ],
    },
    {
      id: 'experience',
      title: 'Experience',
      entries: [
        {
          title: 'Motilal Oswal Financial Services Ltd.',
          tech: ['Next.js', 'React', '.NET', 'AWS'],
          aside: 'May – Jun 2026',
          line: 'Software Development Engineer Intern (Frontend), Riise and Peak, Mumbai',
          bullets: [
            'Shipped production code to two live trading platforms, Riise (ASP.NET MVC) and Peak (Next.js), through pre-prod, UAT and production environments on AWS.',
            'Owned the Bracket Order settings panel and its order detail view end to end, from business requirement spec to released code, and redesigned the feature mid-build when a backend API constraint invalidated the original approach.',
            'Diagnosed and fixed live production incidents triaged through Datadog, across the Next.js frontend and the legacy .NET backend.',
            'Redesigned the auth token handoff to keep credentials out of URLs, and documented 15 feature modules for team onboarding.',
          ],
        },
      ],
    },
    {
      id: 'projects',
      named: true,
      title: 'Projects',
      entries: [
        {
          title: 'Institution’s Innovation Council, VIT',
          site: 'vitinnovations',
          line: 'HTML, CSS, JavaScript',
          bullets: ['Led design and development of the official website for VIT’s innovation office and its units: IIC, EDC, and IPR and Technology Transfer.'],
        },
        {
          // InnoHack 2.0's portal has no public address: the council's own
          // page about it is its link.
          title: 'InnoHack 2.0, Hackathon Management Portal',
          tech: ['React', 'TypeScript', 'Firebase'],
          url: 'https://innovations.vit.ac.in/Projects/',
          aside: 'IIC, VIT',
          line: 'React, TypeScript, Vite, Firebase',
          bullets: [
            'Built the participant and track-admin web apps for a live hackathon of 850+ participants, covering authentication, problem selection, execution phase and logistics requests on a shared real-time Firebase backend.',
            'Architected dual databases: Realtime Database resolves contested seat claims at low latency, Firestore keeps the durable records, and a Cloud Function reconciles the two.',
            'Prevented race conditions on limited seats with atomic decrements enforced in database security rules.',
            'Secured every admin write with role-based access control, through Firebase Auth custom claims.',
            'Drove the whole participant app from one top-level state machine of event phases, instead of routing in each component.',
          ],
          short: [
            'Built the participant and track-admin web apps for a live hackathon of 850+ participants, covering authentication, problem selection, execution phase and logistics on a shared real-time Firebase backend.',
            'Architected dual databases: Realtime Database for low-latency seat claims, Firestore for durable records, synced by a Cloud Function.',
            'Prevented race conditions on limited seats with atomic decrements enforced in database security rules.',
            'Secured every admin write with role-based access control (Firebase Auth custom claims), and ran the participant app on one state machine.',
          ],
        },
        {
          title: 'CashFlow 5.0, Live Event Game Platform',
          tech: ['Next.js', 'React', 'TypeScript', 'Redis'],
          aside: 'Bulls & Bears, VIT',
          line: 'Next.js, TypeScript, MongoDB, Redis',
          bullets: [
            'Engineered a full-stack, two-app platform for a live finance board game with 300+ players: a banker and admin operations console and a team portfolio app.',
            'Ran 30+ concurrent tables in parallel on one shared real-time market ticker.',
            'Modeled every transaction in an append-only, event-sourced ledger with versioned game configuration, so balances are computed, never edited, and rule changes mid-game never alter settled ones.',
            'Ensured data consistency through retries and double taps on congested event wifi, with idempotent writes and server-side role-based authorization.',
            'Optimized holdings-page load from 4.5s to 150ms (30x faster) under CPU throttling by replacing generated SVG artwork with one image.',
          ],
          short: [
            'Engineered a full-stack, two-app platform for a live finance board game with 300+ players: a banker and admin operations console and a team portfolio app, running 30+ concurrent tables on one shared real-time market ticker.',
            'Modeled every transaction in an append-only, event-sourced ledger with versioned game configuration, so rule changes never alter settled balances.',
            'Ensured data consistency through retries on congested event wifi with idempotent writes and server-side role-based authorization.',
            'Optimized holdings-page load from 4.5s to 150ms (30x faster) under CPU throttling by replacing generated SVG artwork with one image.',
          ],
        },
        {
          title: 'GridCalc',
          tech: ['Next.js', 'React', 'TypeScript'],
          site: 'gridcalc',
          line: 'TypeScript, Next.js, React',
          bullets: [
            'Engineered a spreadsheet engine from scratch: a lexer, a Pratt parser, an evaluator and a dependency graph that recalculates only the cells an edit affects.',
            'Virtualized a grid of 10 million cells, mounting about 600 at a time and scrolling at 60 fps.',
            'Implemented 96 functions, XLOOKUP and SUMIFS among them, and detected circular references with Tarjan’s algorithm.',
            'Designed error diagnostics that point at the problem in the formula and offer a one-click fix, on a grid that works by touch, keyboard and screen reader.',
          ],
          short: 'Engineered a spreadsheet engine from scratch (lexer, Pratt parser, evaluator, dependency graph) with incremental recalculation, on a virtualized grid of 10 million cells at 60 fps.',
        },
        {
          title: 'Sasti Dawai',
          tech: ['React', 'Python', 'AWS'],
          site: 'sastidawai',
          line: 'React, Python, AWS (Lambda, Textract, DynamoDB, S3)',
          bullets: [
            'Built a serverless OCR pipeline that turns a prescription photo into exact generic medicines, a daily schedule and the money saved, for Techfest IIT Bombay.',
            'Matched 245,000+ brand variants to Jan Aushadhi generics by exact composition (salt, strength and dosage form), keeping the prescribed medicine when there is no exact match.',
            'Parsed dosing shorthand and Hindi phrases with a deterministic rule engine, calling an LLM only for the lines it can’t read.',
            'Safeguarded prescriptions with presigned, encrypted uploads that expire after a day.',
          ],
          short: 'Built a serverless OCR pipeline that turns a prescription photo into exact generic medicines and a daily schedule, matching 245,000+ brand variants, for Techfest IIT Bombay.',
        },
        {
          title: 'Gullak',
          tech: ['Next.js', 'React', 'TypeScript'],
          site: 'gullak',
          line: 'Next.js, TypeScript, Supabase, Tailwind CSS, Gemini API',
          bullets: [
            'Developed a gamified financial-literacy PWA for students of Classes 6 to 12 in a team of five, with offline-ready lessons in English, Hindi and Telugu.',
            'Simulated investing with paper trading and a replay of the March 2020 market fall on real NIFTY 50 index-fund prices.',
            'Combined an AI tutor, server-graded quizzes and personalized recommendations on a schema-validated REST API.',
          ],
          short: 'Developed a gamified financial-literacy PWA in a team of five: offline-ready lessons in three languages, an AI tutor, paper trading and personalized recommendations.',
        },
        {
          title: 'IPO Allotment Status Bot',
          tech: ['Python'],
          url: 'https://github.com/AbGisHere/IPO-Allotment-Status-Bot',
          line: 'Python, Telegram Bot API',
          bullets: [
            'Automated IPO tracking on Python’s standard library alone: a live calendar, and reminders on the days applications open and close.',
            'Monitored seven registrars for allotments going live, then checked the results of every saved applicant automatically.',
            'Added fuzzy name matching, a portfolio of past results, and Mac and phone notifications, run as a self-restarting background service.',
          ],
          short: 'Automated IPO tracking with zero dependencies: application reminders, allotment alerts across seven registrars, and automatic status checks.',
        },
        {
          title: 'PRO, Project Online Repository',
          tech: ['Next.js', 'React', 'TypeScript'],
          site: 'pro',
          line: 'Next.js, TypeScript, PostgreSQL',
          bullets: [
            'Modeled student projects, teams, guides, technologies and evaluations as 13 related tables, searchable by title, domain, department, technology and year.',
            'Built separate student, faculty and admin views on one REST API, with session sign-in for the web and JWT for API clients.',
          ],
          note: 'student project records on PostgreSQL',
        },
        {
          title: 'Product Explorer',
          tech: ['Next.js', 'React', 'TypeScript'],
          site: 'pm',
          line: 'Next.js, TypeScript',
          bullets: [
            'Built a product catalogue with search, filters, sorting and saved items, its whole state held in the URL.',
            'Cached every view behind one server-side entry, and proved it with a mock origin that counts the requests reaching it.',
          ],
          note: 'server-cached product catalogue',
        },
        {
          title: 'FocusFlow',
          tech: ['Next.js', 'React', 'TypeScript'],
          site: 'focusflow',
          line: 'Next.js, TypeScript, PostgreSQL, Prisma',
          bullets: [
            'Unified a drag-and-drop kanban board, subjects, a calendar and a study timer behind one Google sign-in.',
            'Kept the timer running through refreshes and closed tabs, and turned its sessions into analytics with CSV and PDF export.',
          ],
          note: 'kanban, calendar and study analytics',
        },
        {
          title: 'Brew & Bites',
          tech: ['React'],
          site: 'brew',
          line: 'React, Node.js, Express, MongoDB',
          bullets: ['Digitized a café from menu to receipt, with QR-code ordering at the table and separate views for customers, waiters, chefs and admins.'],
          note: 'café ordering',
        },
        {
          title: 'BusShare',
          tech: ['React', 'TypeScript'],
          url: 'https://bus-share.vercel.app',
          line: 'React, TypeScript, Node.js, Socket.io',
          bullets: [
            'Built a campus bus booking platform with route matching, live buses and QR tickets.',
            'Streamed drivers’ GPS to every passenger in real time, and validated tickets with a camera scanner.',
          ],
          note: 'campus bus booking with route matching',
        },
        {
          title: 'Wealth Wars 2026',
          tech: ['React', 'Redis'],
          line: 'React, Express, MongoDB, Redis',
          bullets: ['Built the platform for a live event where teams bid on companies at auction, trade them and collect payouts, kept light for weak venue wifi.'],
          note: 'live auction game',
        },
      ],
    },
    {
      id: 'hackathons',
      named: true,
      title: 'Hackathons',
      entries: [
        {
          title: 'Quizierra, AI adaptive quizzing platform',
          tech: ['Next.js', 'React', 'TypeScript', 'Python'],
          aside: 'Top 5 overall, Top 2 in track, IIT Bombay Upskill',
          line: 'Next.js, TypeScript, Python, FastAPI',
          url: 'https://github.com/AbGisHere/Quizierra',
          bullets: [
            'Developed a quiz platform that adapts its difficulty to each player’s performance.',
            'Generated questions from uploaded documents with an LLM, and raced players against each other in real time.',
          ],
          short: 'Developed a Next.js and FastAPI platform that adapts its difficulty, generates questions from uploaded documents with an LLM, and races players against each other in real time.',
        },
        {
          title: 'Disaster Response Mesh Network',
          aside: '2nd place (Rs. 30,000), Institution’s Innovation Council, VIT',
          bullets: ['Linked a custom drone and two autonomous rovers over a decentralized P2P mesh with no internet dependency, built and demoed in 36 hours.'],
        },
        {
          title: 'Therma-Triage',
          tech: ['Next.js', 'React', 'TypeScript', 'Python'],
          aside: '2nd place, Green Quest, SRM Chennai',
          line: 'Next.js, TypeScript, Python, FastAPI',
          url: 'https://github.com/AbGisHere/Therma-Triage',
          bullets: [
            'Created a public heatwave alert app and a hospital-side triage dashboard on one real-time backend.',
            'Calculated heat stress from live weather data, and routed people to care by the severity of their symptoms.',
            'Tracked beds, cooling resources and staff surge for hospitals, behind role-based access control.',
          ],
          short: 'Created a public heatwave alert app and a hospital-side triage dashboard on one real-time backend.',
        },
        {
          title: 'Autonomous Cave Exploration Rover',
          aside: '3rd place, IIT Dhanbad',
          bullets: ['Built a modular rover with 3D mapping, toxin detection and sensor-fusion obstacle avoidance.'],
        },
        {
          // Entered as EmpowerHer Marketplace; the same project.
          title: 'Rangaayan, marketplace for rural women entrepreneurs',
          tech: ['Next.js', 'React', 'TypeScript', 'Python'],
          site: 'rangaayan',
          aside: '4th place, Alliance One',
          line: 'Next.js, TypeScript, PostgreSQL, Python, FastAPI',
          bullets: [
            'Connected rural women entrepreneurs to buyers, NGOs and training in a team of three, in English and Hindi.',
            'Integrated an AI service that lists a product from its photo, suggests a price from live competitor prices, and shows demand by region and season.',
          ],
          short: 'Connected rural women entrepreneurs to buyers, NGOs and training in a team of three, with AI pricing and demand insights.',
        },
      ],
    },
    {
      id: 'skills',
      title: 'Skills',
      entries: [
        { title: 'Languages', line: 'JavaScript, TypeScript, Python, C, C++, C#, SQL' },
        { title: 'Frontend', line: 'React.js, Next.js (App Router), Tailwind CSS, design systems, Figma to production code' },
        {
          title: 'Backend and data',
          line: 'Node.js, Express, FastAPI, ASP.NET MVC, REST APIs, Firebase (Firestore, Realtime DB, Cloud Functions), MongoDB, PostgreSQL, MySQL, Redis',
        },
        { title: 'Tooling', line: 'Git, Docker, AWS, Datadog, Vercel, Render, Claude Code, LLM APIs (Anthropic, OpenAI)' },
      ],
    },
    {
      id: 'recognition',
      title: 'Recognition',
      entries: [
        {
          title: 'Silver medal, extempore public speaking',
          aside: 'Southern India Region',
        },
        {
          title: 'Sponsorship team, ACM-VIT Code2Create 7.0',
          bullets: [
            'Worked on the sponsorship drive for a 3,000+ participant hackathon, which closed Rs. 6.5L in cash and over Rs. 1 Cr in kind.',
            'Standardized the team’s outreach into separate enterprise and startup tracks.',
          ],
        },
        {
          title: 'Certifications, Anthropic (via SkillJar)',
          links: [
            { label: 'Introduction to Agent Skills', url: 'https://verify.skilljar.com/c/y6v5sgove3dn' },
            { label: 'Claude Code in Action', url: 'https://verify.skilljar.com/c/xd7fib9kp46m' },
            { label: 'Claude Code 101', url: 'https://verify.skilljar.com/c/zwydwnhy9ove' },
          ],
        },
      ],
    },
  ],
};

/** The résumé cut to one page, from the same entries. */
export function condensed(resume = RESUME) {
  const sections = resume.sections.map(section => {
    const entries = [];
    let also = null;
    for (const { short, note, ...e } of section.entries) {
      if (note) {
        if (!also) entries.push((also = { title: 'Also built', links: [] }));
        also.links.push({ label: e.title.split(',')[0], note, site: e.site, url: e.url });
        continue;
      }
      const bullets = short ? [].concat(short) : e.bullets;
      const { line, ...rest } = e;
      entries.push(bullets?.length === 1 ? { ...rest, aside: e.aside || line, bullets, run: true } : { ...e, bullets });
    }
    return { ...section, entries };
  });
  return { ...resume, sections };
}

/** The certificates, for the page's HTML and the JSON-LD: { label, url }. */
export const CERTIFICATIONS = RESUME.sections.flatMap(s => s.entries).find(e => e.title.startsWith('Certifications')).links;

/** The skills the About app finds in the résumé ("Where I've used"), through `tech`. */
export const RESUME_SKILLS = ['Next.js', 'TypeScript', 'React', 'Python', 'Firebase', 'Redis', '.NET', 'AWS'];
