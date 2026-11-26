// Captures d'écran scriptées : node outils/capture.mjs <url> <préfixe> "<étapes séparées par des virgules>"
// Étapes : sélecteur CSS à cliquer, waitNNN (attente ms), botNNN (laisser le bot jouer NNN ms), shot (capture).
import { chromium, devices } from 'playwright';
const [url = 'http://localhost:4173/', out = 'capture', etapes = ''] = process.argv.slice(2);
const echelle = Number(process.env.ECHELLE ?? 1);
const navigateur = await chromium.launch();
const page = await navigateur.newPage({ ...devices['Pixel 7'], deviceScaleFactor: echelle });
const erreurs = [];
page.on('pageerror', (e) => erreurs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()); });
await page.goto(url);
await page.waitForTimeout(1200);
let n = 1;
const capture = () => page.screenshot({ path: `${out}-${String(n++).padStart(2, '0')}.png` });
await capture();
for (const e of etapes.split(',').filter(Boolean)) {
  if (e === 'shot') await capture();
  else if (e.startsWith('wait')) await page.waitForTimeout(Number(e.slice(4)));
  else if (e.startsWith('bot')) {
    const fin = Date.now() + Number(e.slice(3));
    while (Date.now() < fin) {
      const c = await page.evaluate(() => window.__kevbistro.prochaineCible());
      if (c) await page.locator(c).first().dispatchEvent('pointerdown', { button: 0 });
      await page.waitForTimeout(90);
    }
  } else { await page.locator(e).first().click({ force: true }); await page.waitForTimeout(600); }
}
console.log('erreurs :', JSON.stringify(erreurs));
await navigateur.close();
