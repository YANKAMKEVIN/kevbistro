import type { FullConfig } from '@playwright/test';

/**
 * Machine partagée : avant le premier test, on vérifie que le serveur lancé sur le port choisi sert
 * bien Kevbistro (et pas un autre jeu qui aurait pris le port). Sinon, toute la suite s'arrête net.
 */
export default async function verifierServeur(config: FullConfig): Promise<void> {
  const base = config.projects[0]?.use.baseURL;
  if (!base) throw new Error('baseURL absente de la configuration Playwright');
  const rep = await fetch(base);
  const html = await rep.text();
  if (!rep.ok || !html.includes('<title>Kevbistro')) {
    throw new Error(`Le serveur de ${base} ne sert pas Kevbistro (statut ${rep.status}) : port pris par un autre programme ?`);
  }
}
