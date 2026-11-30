/**
 * Mode de saisie courant : clavier ou doigt/souris.
 * Le focus n'est déplacé d'office (nouvel écran, fenêtre qui s'ouvre) qu'en mode clavier : au doigt,
 * Chrome afficherait sinon l'anneau de focus sur le premier bouton dès le chargement.
 */
let clavier = false;
let installe = false;

export function suivreModeClavier(): void {
  if (installe) return;
  installe = true;
  document.addEventListener('keydown', (ev) => { if (!ev.metaKey && !ev.ctrlKey && !ev.altKey) clavier = true; }, true);
  document.addEventListener('pointerdown', () => { clavier = false; }, true);
}

export function enModeClavier(): boolean {
  return clavier;
}
