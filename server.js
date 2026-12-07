// Serveur local du portfolio : http://localhost:8080
// Sert le site (comme `python3 -m http.server 8080`) ET la route /api/joseph.
// Lancer avec : npm run dev

import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = fileURLToPath(new URL(".", import.meta.url));
if (existsSync(join(RACINE, ".env"))) process.loadEnvFile(join(RACINE, ".env"));
const PORT = Number(process.env.PORT) || 8080;

// Importé après la lecture du .env pour que la clé soit disponible.
const joseph = await import("./api/joseph.js");

const TYPES = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8", ".json": "application/json",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".webp": "image/webp", ".gif": "image/gif", ".ico": "image/x-icon", ".pdf": "application/pdf",
  ".xml": "application/xml", ".txt": "text/plain; charset=utf-8", ".csv": "text/csv; charset=utf-8",
  ".woff2": "font/woff2", ".glb": "model/gltf-binary",
};
// Jamais servis : secrets, code serveur, dépendances.
const INTERDITS = ["node_modules", "api", "server.js", "package.json", "package-lock.json"];

async function servirFichier(chemin, res) {
  let relatif = normalize(decodeURIComponent(chemin)).replace(/^([/\\])+/, "");
  const morceaux = relatif.split(sep);
  if (morceaux.some((m) => m.startsWith(".")) || INTERDITS.includes(morceaux[0])) {
    res.writeHead(404).end("Introuvable");
    return;
  }
  let fichier = join(RACINE, relatif);
  try {
    if ((await stat(fichier)).isDirectory()) fichier = join(fichier, "index.html");
    const contenu = await readFile(fichier);
    res.writeHead(200, { "Content-Type": TYPES[extname(fichier).toLowerCase()] || "application/octet-stream", "Cache-Control": "no-cache" });
    res.end(contenu);
  } catch {
    res.writeHead(404).end("Introuvable");
  }
}

// Convertit la requête Node en Request standard, puis renvoie la Response en flux.
async function servirApi(req, res) {
  const methode = req.method === "OPTIONS" ? "OPTIONS" : req.method === "POST" ? "POST" : null;
  if (!methode) {
    res.writeHead(405, { Allow: "POST, OPTIONS" }).end();
    return;
  }
  const morceaux = [];
  for await (const m of req) morceaux.push(m);
  const request = new Request(`http://localhost:${PORT}${req.url}`, {
    method: methode,
    headers: req.headers,
    body: methode === "POST" ? Buffer.concat(morceaux) : undefined,
  });
  const response = await joseph[methode](request);
  res.writeHead(response.status, Object.fromEntries(response.headers));
  if (response.body) for await (const m of response.body) res.write(m);
  res.end();
}

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, "http://localhost");
  try {
    if (pathname === "/api/joseph") await servirApi(req, res);
    else await servirFichier(pathname, res);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) res.writeHead(500);
    res.end();
  }
}).listen(PORT, () => {
  const f = joseph.fournisseurActif();
  const cle = f ? `clé ${f.nom} trouvée` : "⚠ aucune clé API dans .env";
  console.log(`Portfolio : http://localhost:${PORT}  (Joseph : ${cle})`);
});
