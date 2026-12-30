/**
 * The pictures on the Browser's start page (components/mac/BrowserApp.jsx):
 * each project's own site, as it looks now, saved to public/browser/previews/.
 *
 *   node scripts/browser-previews.mjs            every site
 *   node scripts/browser-previews.mjs gullak pm  only these
 *
 * Run it for a new project, or when a site's front page changes. It only
 * opens the public pages; look at each picture before committing it.
 */
import { mkdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { SITES } from '../components/mac/browserSites.mjs';

const OUT = fileURLToPath(new URL('../public/browser/previews/', import.meta.url));
const only = process.argv.slice(2);
const sites = SITES.filter(s => s.url && !s.native && (!only.length || only.includes(s.id)));
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const shoot = async s => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 960 }, deviceScaleFactor: 1, colorScheme: 'light', reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    await page.goto(s.url, { waitUntil: 'load', timeout: 45_000 });
    await page.waitForTimeout(5000); // fonts, and what a page loads after it
    const file = `${OUT}${s.id}.jpg`;
    const small = `${OUT}${s.id}-400.jpg`;
    const shot = await page.screenshot();
    // JPEG, not WebP: the site's floor is Safari 13.
    await sharp(shot).resize(800, 600).jpeg({ quality: 74, mozjpeg: true }).toFile(file);
    await sharp(shot).resize(400, 300).jpeg({ quality: 78, mozjpeg: true }).toFile(small);
    console.log(`ok   ${s.id}  ${Math.round(statSync(file).size / 1024)} KB / ${Math.round(statSync(small).size / 1024)} KB`);
  } catch (err) {
    console.log(`FAIL ${s.id}  ${err.message.split('\n')[0]}`);
    process.exitCode = 1;
  } finally {
    await context.close();
  }
};
for (let i = 0; i < sites.length; i += 5) await Promise.all(sites.slice(i, i + 5).map(shoot));
await browser.close();
