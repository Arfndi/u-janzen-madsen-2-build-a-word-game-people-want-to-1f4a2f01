import { cpSync, existsSync, mkdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

// Hands the Tile Tide entry in: copies game/ and screenshots/ from this
// repository to the output directory and writes dossier.json beside them.
const repoDir = dirname(fileURLToPath(import.meta.url));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? "/output");

// The gate scorer's caps for this bounty.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000
};

function requireDirectory(path: string, label: string): void {
  if (!existsSync(path) || !statSync(path).isDirectory()) {
    throw new Error(`entry is missing its ${label} directory: ${path}`);
  }
}

function refuseNestedOutput(): void {
  const repo = resolve(repoDir);
  if (outputDir === repo || outputDir.startsWith(repo + sep)) {
    throw new Error("output directory must not sit inside the entry repository");
  }
}

function cleanOwnOutputs(): void {
  for (const name of ["game", "screenshots", "dossier.json"]) {
    rmSync(join(outputDir, name), { recursive: true, force: true });
  }
}

function copyTree(name: string): void {
  cpSync(join(repoDir, name), join(outputDir, name), { recursive: true });
}

function handInEntry(): void {
  refuseNestedOutput();
  requireDirectory(join(repoDir, "game"), "game");
  requireDirectory(join(repoDir, "screenshots"), "screenshots");

  mkdirSync(outputDir, { recursive: true });
  cleanOwnOutputs();
  copyTree("game");
  copyTree("screenshots");

  const dossier = buildDossier(outputDir, CAPS);
  writeFileSync(join(outputDir, "dossier.json"), dossier);
}

handInEntry();
