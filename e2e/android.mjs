/**
 * Parcours complet de l'appli Android de Kevbistro sur un vrai Android (émulateur de la CI ou
 * téléphone branché en USB) : installation, démarrage, polices embarquées, pont natif, réglages,
 * premier service (présentation, tutoriel), commandes servies au doigt jusqu'aux premières pièces,
 * bouton retour (réglages, présentation, service, pause, titre), arrière-plan (pause au retour),
 * portrait imposé, cadence d'images, puis sortie de l'appli.
 *
 * Lancer : npm run mobile:test -- [chemin/vers/app.apk]
 * (APK de debug par défaut : il autorise l'inspection de la WebView par adb)
 */
import { spawn } from 'node:child_process';
import { createWriteStream, mkdirSync, readFileSync } from 'node:fs';
import { back, check, diag, finish, homeAndBack, inForeground, launch, measureFps, MIN_FPS, rotate, sh, shot, sleep, tapOn, until, VERSION } from './android-kit.mjs';

const APK = process.argv[2] || 'android/app/build/outputs/apk/debug/app-debug.apk';
/** Écran actif (pendant un fondu, l'ancien écran reste un instant dans la page). */
const A = '.ecran:not(.sortie) ';
const pieces = (page) => page.evaluate(() => Number(document.querySelector('.ecran:not(.sortie) .pastille-pieces .hud-valeur')?.textContent || 0));

// Prédicats exécutés dans la page : ils ne dépendent que de leur argument.
/** Écran `nom`, sans fenêtre par-dessus. */
const auCalme = (nom) => window.__kevbistro.ecran() === nom && !document.querySelector('.voile [role="dialog"]');
/** Menu de pause du service ouvert. */
const enPause = () => window.__kevbistro.ecran() === 'jeu' && !!document.querySelector('[data-reprendre]');

/** Toucher, puis attente du résultat ; sur l'émulateur lent un toucher se perd parfois : on réessaie. */
async function toucherVers(page, sel, libelle, fn, arg = null) {
  for (let essai = 1; essai <= 3; essai++) {
    if (sel.startsWith('text=') || (await page.evaluate((s) => !!document.querySelector(s), sel))) await tapOn(page, sel);
    if (await page.waitForFunction(fn, arg, { timeout: 8000 }).then(() => true, () => false)) return check(true, libelle);
    console.log(`      essai ${essai} : ${libelle} pas encore là`);
  }
  await diag(libelle);
  return check(false, libelle);
}

/** Bouton retour, puis attente de l'état attendu. */
async function retourVers(page, libelle, fn, arg = null) {
  await back();
  if (await until(page, libelle, fn, 8000, arg)) check(true, libelle);
  else await diag(libelle);
}

// Journal d'Android en continu dans un fichier : il reste lisible même si l'émulateur s'arrête net.
mkdirSync('e2e/out', { recursive: true });
const journal = createWriteStream('e2e/out/logcat-continu.txt');
const logcat = spawn('adb', ['logcat', '-v', 'time'], { stdio: ['ignore', 'pipe', 'ignore'] });
logcat.stdout.pipe(journal);
const finJournal = () => {
  logcat.kill();
  const lignes = readFileSync('e2e/out/logcat-continu.txt', 'utf8').split('\n');
  const utiles = lignes.filter((l) => /chromium|WebView|renderer|lowmem|lmkd|kill|crash|SIGSEGV|OOM|ActivityManager|Capacitor|AndroidRuntime|DEBUG|libc|GL/i.test(l));
  console.log(`      journal continu (${lignes.length} lignes), dernières lignes utiles :\n${utiles.slice(-60).map((l) => '      | ' + l.trim()).join('\n')}`);
};

let error = null;
try {
  const t0 = Date.now();
  const page = await launch(APK);
  await until(page, 'le jeu démarre', () => window.__kevbistro?.ecran() === 'titre' && !!document.querySelector('[data-jouer]') && !document.getElementById('chargement'), 120000);
  check(true, `appli ouverte et écran titre affiché en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  // Charge les polices depuis les fichiers de l'appli (elles ne sont lues qu'à leur premier usage).
  await page.evaluate(() => Promise.all(['400 20px "Lilita One"', '800 20px Nunito'].map((f) => document.fonts.load(f))).then(() => document.fonts.ready)).catch(() => {});
  check(
    await page.evaluate(() => ['Lilita One', 'Nunito'].every((n) => [...document.fonts].some((f) => f.family.replace(/"/g, '') === n && f.status === 'loaded'))),
    'polices embarquées chargées (hors ligne)',
  );
  check(await page.evaluate(() => window.Capacitor?.isNativePlatform() && document.documentElement.classList.contains('natif')), 'pont natif Capacitor actif');
  check((await sh('logcat -d -s Capacitor/Console:*')).includes(`KEVBISTRO natif prêt v${VERSION}`), `plugin App branché (journal : « natif prêt v${VERSION} »)`);
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'portrait : aucun débordement horizontal');
  await shot('1-titre');

  // Réglages au doigt depuis le titre ; le retour ramène au titre.
  await toucherVers(page, 'text=Réglages', 'réglages au toucher', auCalme, 'reglages');
  await retourVers(page, 'retour depuis les réglages : titre', auCalme, 'titre');

  // Premier service : la présentation reste ouverte au retour (on lit les recettes), puis « C'est parti ! ».
  await toucherVers(page, `${A}[data-jouer]`, 'premier service : présentation', () => window.__kevbistro.ecran() === 'jeu' && !!document.querySelector('[data-commencer]'));
  await shot('2-presentation');
  await back();
  await sleep(1500);
  check(await page.evaluate(() => window.__kevbistro.ecran() === 'jeu' && !!document.querySelector('[data-commencer]')), 'retour sur la présentation : elle reste ouverte');
  await toucherVers(page, '[data-commencer]', 'service commencé au doigt', () => window.__kevbistro.enCours());

  // Commandes préparées et servies au doigt (la prochaine action conseillée par le bot du jeu).
  const fin = Date.now() + 120000;
  let gestes = 0;
  while (Date.now() < fin && (await pieces(page)) === 0) {
    const cible = await page.evaluate(() => window.__kevbistro.prochaineCible());
    if (cible) {
      await tapOn(page, cible);
      gestes++;
    } else await sleep(400);
  }
  const gagne = await pieces(page);
  if (!check(gagne > 0, `premier client servi au doigt : ${gagne} pièces en ${gestes} gestes`)) await diag('service au doigt');
  await shot('3-service');

  const fps = await measureFps(page);
  check(fps >= MIN_FPS, `cadence en service : ${fps.toFixed(0)} images/s (minimum ${MIN_FPS} sur l'émulateur)`);

  // Bouton retour en service : pause ; une deuxième fois : le service reprend.
  await retourVers(page, "retour en service : pause (l'appli ne se ferme pas)", enPause);
  await shot('4-pause');
  await retourVers(page, 'retour sur la pause : le service reprend', () => window.__kevbistro.enCours() && !document.querySelector('[data-reprendre]'));

  // Arrière-plan (bouton accueil) : le service attend en pause au retour.
  await homeAndBack();
  await sleep(1500);
  const pause = await page.evaluate(enPause);
  if (!check(pause, `après un passage en arrière-plan : service en pause (${pause})`)) await diag('après accueil');

  // Téléphone tourné à l'horizontale : l'appli reste en portrait, le menu de pause reste entier.
  await rotate(page, 1);
  const tenue = await page.evaluate(() => {
    const inside = (el) => { const b = el?.getBoundingClientRect(); return !!b && b.width > 0 && b.left >= -1 && b.right <= innerWidth + 1 && b.top >= -1 && b.bottom <= innerHeight + 1; };
    const btns = [...document.querySelectorAll('.menu-pause button')];
    return { w: innerWidth, h: innerHeight, portrait: innerHeight > innerWidth, overflow: document.documentElement.scrollWidth > innerWidth + 1, menu: btns.length === 3 && btns.every(inside) };
  });
  check(tenue.portrait && !tenue.overflow && tenue.menu, `téléphone à l'horizontale : toujours en portrait, menu de pause entier (${JSON.stringify(tenue)})`);
  await rotate(page, 0);

  // « Quitter le service » au doigt : la carte ; retour : le titre ; retour : l'appli se ferme.
  await toucherVers(page, 'text=Quitter le service', '« Quitter le service » au doigt : la carte', auCalme, 'carte');
  await shot('5-carte');
  await retourVers(page, 'retour sur la carte : titre', auCalme, 'titre');
  await sleep(800);
  await back();
  await sleep(2500);
  if (!check(!(await inForeground()), "retour depuis le titre : l'appli se ferme")) await diag('retour au titre');
  logcat.kill();
} catch (err) {
  error = err;
  finJournal();
}
await finish(error);
