/** Petits utilitaires DOM typés. */

type Attrs = Record<string, string | number | boolean | undefined>;
type Enfant = Node | string | null | undefined | false;

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...enfants: Enfant[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (k === 'class') el.className = String(v);
    else if (k === 'text') el.textContent = String(v);
    else if (k === 'html') el.innerHTML = String(v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const e of enfants) if (e) el.append(e);
  return el;
}

/** Associe une action au toucher (pointerdown pour la réactivité, clavier pour l'accessibilité). */
export function auToucher(el: HTMLElement, fn: (ev: Event) => void): void {
  el.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0) return;
    ev.preventDefault();
    fn(ev);
  });
  el.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      fn(ev);
    }
  });
}

/** Bouton « clic » classique (relâchement), pour les menus. */
export function bouton(texte: string, classe: string, fn: () => void, attrs: Attrs = {}): HTMLButtonElement {
  const b = h('button', { class: `btn ${classe}`, type: 'button', ...attrs }, h('span', { text: texte }));
  b.addEventListener('click', () => fn());
  return b;
}

/** Met à jour un style ou un texte seulement s'il a changé (évite les recalculs inutiles). */
export class Cache {
  private valeurs = new WeakMap<Element, Map<string, string>>();

  private changed(el: Element, cle: string, v: string): boolean {
    let m = this.valeurs.get(el);
    if (!m) {
      m = new Map();
      this.valeurs.set(el, m);
    }
    if (m.get(cle) === v) return false;
    m.set(cle, v);
    return true;
  }

  texte(el: HTMLElement, v: string): void {
    if (this.changed(el, 'text', v)) el.textContent = v;
  }

  style(el: HTMLElement, prop: string, v: string): void {
    if (this.changed(el, `s:${prop}`, v)) el.style.setProperty(prop, v);
  }

  classe(el: HTMLElement, nom: string, actif: boolean): void {
    if (this.changed(el, `c:${nom}`, actif ? '1' : '0')) el.classList.toggle(nom, actif);
  }

  attr(el: HTMLElement, nom: string, v: string): void {
    if (this.changed(el, `a:${nom}`, v)) el.setAttribute(nom, v);
  }
}

export function vibrer(ms: number | number[]): void {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* non supporté */
  }
}
