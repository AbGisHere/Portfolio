import { SITES } from '../components/mac/browserSites.mjs';

/**
 * Facts about the site that more than one file needs: metadata, JSON-LD,
 * robots, sitemap. Keep this to things that are true today — see PRODUCT.md's
 * evidence rules before adding anything here.
 */

// The canonical origin. The domain lives in config, not here: `SITE_URL`
// overrides (e.g. to pick one of several production domains), then Vercel's
// `VERCEL_PROJECT_PRODUCTION_URL` (set on every build, the project's primary
// production domain), then localhost for local builds.
const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const url = (
  process.env.SITE_URL ||
  (productionHost ? `https://${productionHost}` : 'http://localhost:3000')
).replace(/\/$/, '');

export const SITE = {
  url,
  name: 'Abhinav Gupta',
  givenName: 'Abhinav',
  familyName: 'Gupta',
  alternateName: 'AbG',
  // (0.6.58) The rights line on every surface that carries the site's facts
  // (the page's HTML, the JSON-LD, the copyright meta tag, llms.txt,
  // robots.txt), as LICENSE states it.
  copyright: 'Copyright © 2026 Abhinav Gupta. All rights reserved.',
  role: 'Software engineer',
  // (0.6.37) What the title adds after the role: the stack people search.
  focus: 'Next.js, React & WebGL',
  // (0.6.32) Under 160 characters, so search results show it whole.
  description:
    'Abhinav Gupta (AbG), software engineer from Mumbai studying CSE at VIT Vellore. Next.js, React and WebGL, and a portfolio whose laptop runs its own OS.',
  github: 'https://github.com/AbGisHere',
  githubUser: 'AbGisHere',
  linkedin: 'https://www.linkedin.com/in/abhinav-gupta-9bab7a374/',
  // (0.6.37) Facts from the owner's résumé (September 2026), public ones
  // only: never the phone or the personal address.
  home: { city: 'Mumbai', region: 'Maharashtra', country: 'IN' },
  education: {
    school: 'Vellore Institute of Technology (VIT), Vellore',
    schoolShort: 'VIT Vellore',
    schoolUrl: 'https://vit.ac.in',
    degree: 'B.Tech in Computer Science and Engineering (CSE Core)',
    graduates: 2029,
  },
  experience: [
    {
      role: 'Software Development Engineer Intern (Frontend)',
      org: 'Motilal Oswal Financial Services',
      where: 'Mumbai',
      when: 'May – June 2026',
      what: 'Shipped production code on two live trading platforms, Riise (ASP.NET MVC) and Peak (Next.js), on AWS: owned the Bracket Order settings feature end to end and fixed live production incidents traced through Datadog.',
    },
  ],
  work: [
    // (0.6.58) VIT Innovations moved to the Browser's projects (PROJECTS, below).
    { name: 'InnoHack 2.0, Hackathon Management Portal (Institution’s Innovation Council, VIT)', url: 'https://innovations.vit.ac.in/Projects/', what: 'Participant and track-admin apps for a live hackathon of 850+ participants, on a shared real-time backend. React, TypeScript, Firebase.' },
    { name: 'CashFlow 5.0 (Bulls & Bears, VIT)', what: 'A live finance board-game platform for 300+ players across 30+ tables on one real-time market, built on an append-only ledger. Next.js, TypeScript, MongoDB, Redis.' },
    { name: 'IPO Allotment Status Bot', url: 'https://github.com/AbGisHere/IPO-Allotment-Status-Bot', what: 'A Telegram bot that reminds you to apply for Indian IPOs, alerts you when an allotment goes live and checks whether you got shares, across seven registrars. Python, no dependencies.' },
    { name: 'BusShare', url: 'https://bus-share.vercel.app', what: 'A campus bus booking platform with route matching: live buses, QR tickets, and views for passengers, drivers and admins. React, TypeScript, Node.js.' },
    { name: 'Wealth Wars 2026', what: 'The platform for a live event where teams bid on companies at auction, trade them and collect payouts. React, Express, MongoDB, Redis.' },
    { name: 'Autologin VIT Wi-Fi', url: 'https://github.com/AbGisHere/Autologin-VIT-Wifi', what: 'A small macOS background agent that keeps a Mac signed in to the VIT hostel Wi-Fi. Shell.' },
    { name: 'Sponsorship team, ACM-VIT Code2Create 7.0', what: 'Worked on the sponsorship drive for a hackathon of 3,000+ participants.' },
  ],
  awards: [
    'Quizierra, an AI adaptive quizzing platform: Top 5 overall, Top 2 in track, IIT Bombay Upskill',
    'Disaster Response Mesh Network: 2nd place, Institution’s Innovation Council, VIT',
    'Therma-Triage: 2nd place, Green Quest, SRM Chennai',
    'Autonomous Cave Exploration Rover: 3rd place, IIT Dhanbad',
    'Rangaayan, a marketplace for rural women entrepreneurs: 4th place, Alliance One',
    'Silver medal, Southern India Region, extempore public speaking',
  ],
  skills: [
    'JavaScript', 'TypeScript', 'Python', 'C', 'C++', 'C#', 'SQL',
    'React', 'Next.js', 'WebGL', 'GLSL', 'Tailwind CSS',
    'Node.js', 'Express', 'FastAPI', 'ASP.NET MVC', 'REST APIs',
    'Firebase', 'MongoDB', 'PostgreSQL', 'MySQL', 'Redis',
    'Git', 'Docker', 'AWS', 'Datadog', 'Vercel', 'LLM APIs',
  ],
  // The public address (forwards to the owner); never the private one.
  email: 'hello@abgupta.me',
};

// (0.6.32) The projects, as the OS's Browser lists them (browserSites.mjs),
// for the page's own HTML, the JSON-LD and llms.txt: one list, so they
// can't drift apart. Each at its site's root.

export const PROJECTS = SITES.filter(s => !s.native && s.url).map(s => ({
  id: s.id,
  name: s.title,
  url: `${new URL(s.url).origin}/`,
  description: s.blurb,
}));
