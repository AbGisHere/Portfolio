# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

[2026-09-23: the Vite/React SPA has been replaced — this is now the shipped stack, not a plan.] Next.js 16 (App Router) + React 19, plain JS/JSX (no TypeScript), plain CSS, split into per-component CSS Modules (`app/globals.css` holds tokens, reset and base type only). Fonts self-hosted via `next/font/local` [2026-11-23, 0.5.32; `next/font/google` before]: Unbounded (display, 800 only) + JetBrains Mono (body/labels); the device screen's OS uses the system UI face. Scroll: [2026-12-05, 0.6.19–0.6.20; Lenis removed in 0.6.20] wheel, swipe and keys glide natively between four viewpoints at one steady pace, and the scroll layer publishes the descent's progress (`about`, `desk`, `contact`) to a store the scene reads; [2026-09-30, 0.2.8] GSAP, installed but never shipped, was removed; no animation library. The scene is a hand-written WebGL2 renderer (`components/gradient/gl/`, no three.js): the 3D opening raymarched [0.5], the meadow, desk, house and pool as meshes built in code [0.3–0.4], the device screen's wallpaper and glass [0.6], driven by per-theme recipe files under `components/gradient/recipes/`. [WebGL the default from 0.1.4.] A layered DOM renderer (`components/gradient/layers/`, from 0.1.8) is the fallback, drawing the 2D scene. Vercel Web Analytics (cookieless), on Vercel builds only. [2026-12-10, 0.6.26] Two small server routes for the OS's apps: `app/api/mail` (sends through Resend; nothing stored) and `app/api/github` (public repos, cached ten minutes). Deployed on Vercel [2026-09-24]; [2026-09-30] on the custom domain abgupta.me, the primary production domain (www.abgupta.me and the earlier abgishere.vercel.app and abgupta.vercel.app redirect to it). The canonical one is set in config (`SITE_URL`, else Vercel's primary production domain), not in code.

## Users

Mixed general audience — no single dominant persona. Recruiters/hiring managers, fellow developers, collaborators, and casual visitors (friends, social shares) all land on the same link and self-select what they explore (resume, dev log, projects, contact).

## Product Purpose

The portfolio's job is (1) get the visitor to view real work (resume, projects, dev log) and take a next step, and (2) be memorable/impressive as an experience in itself — through a continuous, scroll-driven cinematic narrative in the spirit of `why.zero.university`: each scroll increment reveals/unwraps the next beat rather than the visitor paging through static sections.

## Positioning

The differentiator: a single continuous scroll experience where every scroll delta is staged as a reveal — content, motion, and transitions choreographed as one narrative arc, not sections stacked on a page. The scene is built layer by layer (`0.1.x`–`0.6.x` so far: the atmosphere, the pull-back, the desk, the house and pool, the 3D opening, the device screen); the content beats are staged against it in later lines.

## Quality constraints

Full quality is mandatory: the complete intended scene (every piece of geometry, plant variation, precision, resolution and sample count) at 120 fps on the M4 and the screen's rate on normal phones. Performance work does the same picture with less, checked by parity. One exception (the owner, 2026-11-20): a pass may render at lower resolution while the camera moves, as long as the frame the scroll stops on is full quality; not the whole frame on the desk-to-pool climb (too soft, off since 0.5.20). The curtains and clothes are out of the house on the owner's call (0.4.47); new ones are to come.

## Operating Context

Visitor arrives via a shared link with no prior context and the entire experience unfolds through scrolling. Today the page opens tilted up into the sky while the 3D mountains get ready, eases down onto them, then flies down a valley onto a desk in a meadow, where a laptop (an iPhone Duo on portrait screens) runs an OS of the site's own; past the desk it turns toward a house on a hill and ends over its terrace pool. The sun or moon, the desk lamp and the OS's Dark Mode switch day and night; the lamp can also be dragged. The OS's first apps are built: Mail, which really sends to the owner, and the Browser, with the owner's deployed projects framed live (`0.6.26`); the Duo runs the same OS in its own layout (`0.6.30`). The rest of its apps (about, résumé, dev log) and the contact form over the pool are still to come. Whether an admin surface is wanted at all is undecided.

## Capabilities and Constraints

- Next.js 16 App Router + React 19; no backend beyond the two routes the OS's apps use (`app/api/mail`, `app/api/github`). Whether a multi-route structure fits a "continuous scroll" experience, versus staying one page, is undecided — resolve in new-work.
- The rebuild ships layer by layer, and the version line tracks which layer: `0.1.x` the atmosphere, `0.2.x` the camera pull-back (about), `0.3.x` the desk (projects), `0.4.x` the house and its pool (contact), `0.5.x` the opening hills in 3D, `0.6.x` the device screen (current), `0.7.x` header navigation, `0.8.x` real content, then `1.0.0`. Current version: 0.6.71. Per-release history, with what each release measured: `CHANGELOG.md`; the plan: `ROADMAP.md`.
- The responsive/viewport approach for the scroll narrative is undecided — resolve in new-work.
- Real content (dev log, contact, and the résumé and projects outside the device screen) still needs to be added to the continuous scene. The scene itself is built: the 3D opening (a hero peak and its range in valley mist under a physically lit sky, the real moon by night, a timelapse switch), the flight down a valley onto a desk in a meadow, a 14-inch MacBook Pro on the desk (an iPhone Duo in Night Sky on portrait viewports, which unfolds and stands against books), the desk lamp as a second day/night switch that can be dragged, and past the desk a house on a hill, furnished and lit room by room, ending over its pool, where the contact form is planned. The laptop has the Apple logo on its lid (the owner's `0.3.9` decision superseded the original no-logo plan). The device screen (`0.6.x`) is a full OS of the site's own (the owner, 2026-12-04, reversing the earlier "not an OS"; the retired OS's name and branding stay dropped): a live 3D wallpaper, real WebGL glass, a menu bar, the laptop's Dynamic Island, a dock, windows, Notification and Control Centres, on the laptop and (in its own layout) the Duo. Its apps: Mail, the Browser (the projects, each opening its live deployment in an iframe), the Terminal, the Finder, About (the résumé, with two PDFs), Settings and Spotlight (search, and answers written from the résumé) are built; Notes, Photos and the dev log are still to come. The scene is procedural geometry lit live by the sky and the lamp; only the house's lamps are baked, into a lightmap shipped with the site. Full plan in `ROADMAP.md`.

## Brand Commitments

- Personal identity: Abhinav Gupta ("AbG"). No product name or wordmark beyond that — the earlier "AbG OS" branding is dropped. [2026-09-23: user decision.]
- The visual world starts from the atmosphere layer: Unbounded (display) + JetBrains Mono (body/labels), and the day/night scene palettes carried by the `dusk-ember` and `moonlit` recipes. Content-layer visuals are still chosen fresh in new-work, informed by but not copying `why.zero.university`'s specific imagery (liquid-metal renders, corporate-logo tokens, Michelangelo homage are that site's content, not a reusable asset).

## Evidence on Hand

- Resume and DevLog content are real and finalized — do not invent, alter, or embellish claims. This still applies regardless of mechanism.
- No testimonials, client logos, or usage metrics exist — do not fabricate social proof.

## Product Principles

- Every scroll increment should feel staged and earned — a deliberate reveal, not a static section boundary — this is the core craft bar for the new direction.
- Content surfaces (Resume, DevLog, Projects) carry real, finalized claims — treat them with the same accuracy bar as a real resume/CV, not marketing copy.
- Borrow Zero's structural idea (gamified/staged scroll-reveal choreography) and its ambition level, not its literal imagery or illustration style.
- Both goals (getting hired, being memorable) must stay reachable — a purely artistic scroll piece that buries the resume/contact path fails the brief.
