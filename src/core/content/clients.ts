import type { ClientType } from '../types';

const LISTE: readonly ClientType[] = [
  { id: 'brique', nom: 'Brique', sprite: 'client_brique', patience: 1.1, pourboire: 1, replique: 'Une faim de chantier !' },
  { id: 'pivoine', nom: 'Mamie Pivoine', sprite: 'client_pivoine', patience: 1.25, pourboire: 1.2, replique: 'Prends ton temps, mon petit.' },
  { id: 'gus', nom: 'Gus', sprite: 'client_gus', patience: 0.75, pourboire: 1.3, replique: 'Vite, j’ai une livraison !' },
  { id: 'lune', nom: 'Lune', sprite: 'client_lune', patience: 1, pourboire: 0.9, replique: 'Hmm… je réfléchis.' },
  { id: 'bobine', nom: 'Bobine', sprite: 'client_bobine', patience: 1, pourboire: 1, replique: 'Cousu main, j’espère !' },
  { id: 'zephyr', nom: 'Zéphyr', sprite: 'client_zephyr', patience: 0.95, pourboire: 1.1, replique: 'Ça swingue ici !' },
  { id: 'tortille', nom: 'Pr Tortille', sprite: 'client_tortille', patience: 1.5, pourboire: 0.8, replique: 'La patience est une vertu.' },
  { id: 'mimi', nom: 'Mimi Paillettes', sprite: 'client_mimi', patience: 0.7, pourboire: 2, replique: 'Je suis attendue, chéri.' },
];

export const CLIENTS: Readonly<Record<string, ClientType>> = Object.fromEntries(LISTE.map((c) => [c.id, c]));

export function client(id: string): ClientType {
  const c = CLIENTS[id];
  if (!c) throw new Error(`Client inconnu : ${id}`);
  return c;
}
