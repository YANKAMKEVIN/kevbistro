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

/**
 * Met à jour un style, un texte ou une classe seulement s'il a changé (évite les recalculs inutiles).
 * Une table par type de valeur : aucune clé n'est construite à chaque appel, donc aucune allocation par image.
 */
export class Cache {
  private readonly textes = new WeakMap<Element, string>();
  private readonly styles = new WeakMap<Element, Map<string, string>>();
  private readonly nombres = new WeakMap<Element, Map<string, number>>();
  private readonly classes = new WeakMap<Element, Map<string, boolean>>();
  private readonly attrs = new WeakMap<Element, Map<string, string>>();

  private static table<V>(w: WeakMap<Element, Map<string, V>>, el: Element): Map<string, V> {
    let m = w.get(el);
    if (!m) {
      m = new Map();
      w.set(el, m);
    }
    return m;
  }

  texte(el: HTMLElement, v: string): void {
    if (this.textes.get(el) === v) return;
    this.textes.set(el, v);
    el.textContent = v;
  }

  style(el: HTMLElement, prop: string, v: string): void {
    const m = Cache.table(this.styles, el);
    if (m.get(prop) === v) return;
    m.set(prop, v);
    el.style.setProperty(prop, v);
  }

  /**
   * Variable CSS numérique arrondie à `pas` près : la chaîne n'est construite (et le style écrit)
   * que si la valeur arrondie change, ce qui évite un toFixed par image pour chaque jauge.
   */
  nombre(el: HTMLElement, prop: string, v: number, pas = 0.005): void {
    const arrondi = Math.round(v / pas) * pas;
    const m = Cache.table(this.nombres, el);
    if (m.get(prop) === arrondi) return;
    m.set(prop, arrondi);
    el.style.setProperty(prop, String(Math.round(arrondi * 1000) / 1000));
  }

  classe(el: HTMLElement, nom: string, actif: boolean): void {
    const m = Cache.table(this.classes, el);
    if (m.get(nom) === actif) return;
    m.set(nom, actif);
    el.classList.toggle(nom, actif);
  }

  attr(el: HTMLElement, nom: string, v: string): void {
    const m = Cache.table(this.attrs, el);
    if (m.get(nom) === v) return;
    m.set(nom, v);
    el.setAttribute(nom, v);
  }
}

export function vibrer(ms: number | number[]): void {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* non supporté */
  }
}
