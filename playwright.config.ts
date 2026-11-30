import { defineConfig, devices } from '@playwright/test';

// Port du serveur de prévisualisation : réglable (machines partagées), 4173 par défaut.
const port = Number(process.env['PORT_E2E'] ?? 4173);

export default defineConfig({
  testDir: 'e2e',
  // Vérifie que la page servie est bien Kevbistro avant de lancer les tests.
  globalSetup: './e2e/verif-serveur.ts',
  timeout: 600_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    ...devices['Pixel 7'],
    trace: 'off',
  },
  webServer: {
    command: `npx vite preview --port ${port} --strictPort`,
    port,
    // Machine partagée : ne jamais réutiliser un serveur déjà lancé (ce pourrait être un autre jeu).
    reuseExistingServer: false,
  },
});
