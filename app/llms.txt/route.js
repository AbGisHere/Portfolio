import { SITE } from '../site';

// A plain-markdown summary for LLM agents (llmstxt.org). Generated rather than
// a file in public/, so its links follow SITE.url. Built once, served static.
export const dynamic = 'force-static';

export function GET() {
  const body = `# ${SITE.name}

> ${SITE.description} This is his personal portfolio site.

The site is a single continuous, scroll-driven experience rather than a page of stacked sections. It opens on 3D mountain peaks in valley mist under a real-light sky (a short tilt down from the sky on first load), with a day/night toggle (click the sun or moon, click the desk lamp later on, or toggle Dark Mode in the OS Control Centre; the desk lamp can also be dragged). Scrolling glides at a steady pace between four viewpoints — the peaks, the desk, the device screen and the house's pool — with film letterboxing and speed lines on the journeys between them. The camera flies down a valley onto a desk in a meadow, where a laptop (an iPhone Duo on portrait screens) runs an operating system of the site's own, built for the site: a live 3D wallpaper, real glass, a menu bar, the laptop's Dynamic Island, a dock, windows, and Notification and Control Centres. Its Mail app sends a real message to Abhinav, and its Browser opens his deployed projects live. Past the desk the camera turns to a house on a hill and ends over its pool, where contact will be. Resume and dev log content arrives in later releases and will be listed here as it ships.

## Projects

- [Gullak](https://gullak.abgupta.me): learn money by practising with play money on real markets
- [PRO](https://pro.abgupta.me): Project Online Repository, a department's record of student projects
- [GridCalc](https://gridcalc.abgupta.me): a virtualized spreadsheet with its own formula parser and dependency-aware recalculation
- [Product Explorer](https://pm.abgupta.me): browse, search and save products from a live catalogue
- [FocusFlow](https://focusflow.abgupta.me): a productivity dashboard for tasks, a kanban board, calendar and study timer
- [Rangaayan](https://rangaayan.abgupta.me): a marketplace for rural women entrepreneurs, with NGO training and AI pricing (built with Sunrit Jana and Bhakti Wagh)
- [Sasti Dawai](https://sastidawai.abgupta.me): a prescription photo becomes the exact Jan Aushadhi generics and a clear medicine schedule, built on AWS for Techfest IIT Bombay
- [Brew & Bites](https://brewandbites.abgupta.me): a website for a café

## Links

- [Portfolio](${SITE.url}): the site itself
- [GitHub](${SITE.github}): code and projects
`;
  return new Response(body, {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  });
}
