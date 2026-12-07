import type { Page } from '@playwright/test';
import { actif } from './aides';

/**
 * Cibles au doigt : pour chaque bouton visible, on mesure la zone réellement touchable
 * en balayant depuis son centre avec elementFromPoint (le navigateur fait le test de visée, donc
 * une zone agrandie par ::before compte, et un voisin qui recouvre la cible la réduit).
 * `min` : 48 px CSS pour les menus et le HUD ; les cases de la cuisine (grill, assiettes), elles, gardent
 * leur plancher de 44 px sur les plus petits téléphones (voir CUISINE_MIN).
 */
export const CUISINE_MIN = 44;

export async function tropPetites(page: Page, selecteur: string, min = 48): Promise<string[]> {
  return actif(page).locator(selecteur).evaluateAll((els, MIN) => {
    const touche = (e: Element, x: number, y: number): boolean => {
      const t = document.elementFromPoint(x, y);
      if (!t) return false;
      if (t === e || e.contains(t)) return true;
      // Un contrôle dans un <label> : toucher le libellé l'active aussi.
      const libelle = e.closest('label');
      return !!libelle && libelle.contains(t) && !t.closest('button, [role="button"]');
    };
    const etendue = (e: Element, cx: number, cy: number, dx: number, dy: number): number => {
      let n = 0;
      while (n < 80 && touche(e, cx + dx * (n + 1), cy + dy * (n + 1))) n++;
      return n;
    };
    const fautes: string[] = [];
    for (const e of els) {
      const r = e.getBoundingClientRect();
      if (r.width === 0 || r.bottom < 0 || r.top > innerHeight) continue;
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      if (!touche(e, cx, cy)) continue; // recouverte (fenêtre, voile) : hors sujet ici
      const h = 1 + etendue(e, cx, cy, 0, -1) + etendue(e, cx, cy, 0, 1);
      const l = 1 + etendue(e, cx, cy, -1, 0) + etendue(e, cx, cy, 1, 0);
      if (h < MIN || l < MIN) fautes.push(`${(e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 30)} : ${l}×${h}`);
    }
    return fautes;
  }, min);
}

/** Sélecteur de toutes les cibles tactiles d'un écran. */
export const CIBLES = 'button:not([disabled]), [role="button"]';

/**
 * Textes de l'écran affiché dont le contraste est sous 4,5:1.
 * Le contraste est mesuré sur les couleurs réellement calculées : la couleur du texte (son alpha et
 * l'opacité de ses ancêtres composés) contre le fond obtenu en empilant les fonds des ancêtres jusqu'au
 * premier opaque. Un texte cerné (-webkit-text-stroke) se lit par son contour : on retient le meilleur
 * des deux contrastes, remplissage/contour ou contour/fond. Les contrôles désactivés sont ignorés.
 */
export async function textesPeuLisibles(page: Page, seuil = 4.5): Promise<string[]> {
  return actif(page).evaluate((ecran, min) => {
    type C = [number, number, number, number];
    const lin = (v: number): number => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
    const lum = (c: C): number => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
    const ratio = (a: C, b: C): number => { const [h, l] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number]; return (h + 0.05) / (l + 0.05); };
    const rgba = (css: string): C => { const m = (css.match(/[\d.]+/g) ?? []).map(Number); return [m[0] ?? 0, m[1] ?? 0, m[2] ?? 0, m[3] ?? 1]; };
    const sur = (dessus: C, dessous: C): C => { const a = dessus[3]; return [dessus[0] * a + dessous[0] * (1 - a), dessus[1] * a + dessous[1] * (1 - a), dessus[2] * a + dessous[2] * (1 - a), 1]; };
    const fautes: string[] = [];
    const vus = new Set<Element>();
    const marcheur = document.createTreeWalker(ecran, NodeFilter.SHOW_TEXT);
    while (marcheur.nextNode()) {
      const el = marcheur.currentNode.parentElement;
      if (!el || vus.has(el) || !marcheur.currentNode.textContent?.trim()) continue;
      vus.add(el);
      const r = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      if (r.width === 0 || r.height === 0 || style.visibility === 'hidden' || el.closest('[disabled], [inert]')) continue;
      let opacite = 1;
      const couches: C[] = [];
      for (let e: Element | null = el; e && e !== document.documentElement; e = e.parentElement) {
        const c = getComputedStyle(e);
        opacite *= Number(c.opacity);
        const fond = rgba(c.backgroundColor);
        if (fond[3] > 0) couches.push(fond);
        if (fond[3] >= 1) break;
      }
      if (opacite < 0.05) continue;
      // Sans fond opaque trouvé : l'ardoise de la scène.
      let fond: C = [43, 43, 43, 1];
      for (let i = couches.length - 1; i >= 0; i--) fond = sur(couches[i]!, fond);
      const encre = rgba(style.color);
      encre[3] *= opacite;
      const texte = sur(encre, fond);
      const contour = parseFloat(style.webkitTextStrokeWidth) > 0 ? rgba(style.webkitTextStrokeColor) : null;
      const contraste = contour ? Math.max(ratio(texte, contour), ratio(contour, fond)) : ratio(texte, fond);
      if (contraste < min) fautes.push(`« ${el.textContent?.trim().slice(0, 30)} » : ${contraste.toFixed(2)}:1`);
    }
    return fautes;
  }, seuil);
}
