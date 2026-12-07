// Agent « Joseph » : répond aux questions d'entretien à partir du portfolio.
// Modèle : Groq, Gemini ou Mistral, selon la clé remplie dans .env.
// Fonction au format Web standard (Request -> Response) :
// - en local, server.js l'appelle ;
// - sur Vercel, le fichier api/joseph.js devient automatiquement la route /api/joseph.
// La clé API reste ici, côté serveur : elle n'est jamais envoyée au navigateur.

import { PROFIL } from "./_profil.js";

// Fournisseurs gratuits au même format d'API : le premier dont la clé est remplie dans .env est utilisé.
const FOURNISSEURS = [
  { nom: "Groq", cle: "GROQ_API_KEY", url: "https://api.groq.com/openai/v1/chat/completions", modele: "openai/gpt-oss-120b", options: { reasoning_effort: "low" } },
  { nom: "Gemini", cle: "GEMINI_API_KEY", url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", modele: "gemini-2.5-flash" },
  { nom: "Mistral", cle: "MISTRAL_API_KEY", url: "https://api.mistral.ai/v1/chat/completions", modele: "mistral-small-latest" },
];
export function fournisseurActif() {
  return FOURNISSEURS.find((f) => process.env[f.cle]?.trim()) || null;
}
const MAX_MESSAGES = 16; // historique gardé (8 questions / 8 réponses)
const MAX_CARACTERES = 800; // longueur maximale d'une question
const LIMITE_PAR_IP = 20; // questions par IP…
const FENETRE_MS = 10 * 60 * 1000; // …toutes les 10 minutes

const ORIGINES = (process.env.ALLOWED_ORIGINS ||
  "http://localhost:8080,https://josephhalle-dev.github.io")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

const compteurs = new Map();

// Autorisé : le site lui-même (même adresse que l'API, ex. Vercel) + les adresses de ALLOWED_ORIGINS.
function origineAutorisee(request) {
  const origine = request.headers.get("origin");
  if (!origine) return true;
  return origine === new URL(request.url).origin || ORIGINES.includes(origine);
}

function entetesCors(request) {
  const origine = request.headers.get("origin");
  const h = { Vary: "Origin" };
  if (origine && origineAutorisee(request)) {
    h["Access-Control-Allow-Origin"] = origine;
    h["Access-Control-Allow-Methods"] = "POST, OPTIONS";
    h["Access-Control-Allow-Headers"] = "Content-Type";
  }
  return h;
}

function erreur(request, status, message) {
  return Response.json({ erreur: message }, { status, headers: entetesCors(request) });
}

function tropDeQuestions(ip) {
  const maintenant = Date.now();
  const recentes = (compteurs.get(ip) || []).filter((t) => maintenant - t < FENETRE_MS);
  recentes.push(maintenant);
  compteurs.set(ip, recentes);
  if (compteurs.size > 5000) compteurs.clear(); // garde-fou mémoire
  return recentes.length > LIMITE_PAR_IP;
}

// Vérifie l'historique envoyé par le navigateur et le ramène au format de l'API.
function lireMessages(corps) {
  const bruts = Array.isArray(corps?.messages) ? corps.messages.slice(-MAX_MESSAGES) : null;
  if (!bruts || bruts.length === 0) return null;
  const messages = [];
  for (const m of bruts) {
    if ((m?.role !== "user" && m?.role !== "assistant") || typeof m.content !== "string") return null;
    const texte = m.content.trim().slice(0, m.role === "user" ? MAX_CARACTERES : 4000);
    if (!texte) return null;
    messages.push({ role: m.role, content: texte });
  }
  while (messages.length && messages[0].role !== "user") messages.shift();
  if (!messages.length || messages.at(-1).role !== "user") return null;
  return messages;
}

// Base de faits Supabase : les faits confirmés les plus proches de la question.
// Facultative : sans SUPABASE_URL ou si la base ne répond pas en 2,5 s, Joseph répond avec son seul profil.
async function faitsPertinents(messages) {
  const url = process.env.SUPABASE_URL?.trim();
  const cle = process.env.SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !cle) return "";
  // La dernière question, plus la précédente pour les relances du type « et ensuite ? ».
  const questions = messages.filter((m) => m.role === "user").slice(-2).map((m) => m.content).join(" ");
  try {
    const r = await fetch(`${url}/rest/v1/rpc/chercher_faits`, {
      method: "POST",
      headers: { apikey: cle, "Content-Type": "application/json" },
      body: JSON.stringify({ question: questions, nb: 5 }), // 5 faits : la limite gratuite Groq est de 8 000 tokens/min
      signal: AbortSignal.timeout(2500),
    });
    if (!r.ok) {
      console.error("[joseph] Supabase", r.status, (await r.text()).slice(0, 200));
      return "";
    }
    const faits = await r.json();
    if (!Array.isArray(faits) || !faits.length) return "";
    return "\n\nFAITS COMPLÉMENTAIRES (base de données de Joseph, aussi vrais que les FAITS ; utilise-les seulement s'ils répondent à la question)\n" +
      faits.map((x) => `- ${x.sujet} : ${x.contenu}`).join("\n");
  } catch (e) {
    console.error("[joseph] Supabase injoignable :", e.message);
    return "";
  }
}

function messageErreur(f, status) {
  if (status === 401 || status === 403) return `Clé API refusée : vérifiez ${f.cle} dans le fichier .env.`;
  if (status === 402) return `Le compte ${f.nom} n'a pas d'offre API active.`;
  if (status === 404) return `Modèle introuvable chez ${f.nom} : changez JOSEPH_MODEL dans le fichier .env.`;
  if (status === 429) return "Trop de demandes en ce moment (limite de la clé gratuite) : réessayez dans une minute.";
  return "Joseph a perdu le fil. Réessayez dans un instant.";
}

export function OPTIONS(request) {
  return new Response(null, { status: 204, headers: entetesCors(request) });
}

export async function POST(request) {
  if (!origineAutorisee(request)) {
    return erreur(request, 403, "Origine non autorisée.");
  }
  const f = fournisseurActif();
  if (!f) {
    return erreur(request, 503, "Joseph n'est pas encore branché : aucune clé API (GROQ_API_KEY, GEMINI_API_KEY ou MISTRAL_API_KEY) dans le fichier .env.");
  }
  const cle = process.env[f.cle].trim();

  const ip = (request.headers.get("x-forwarded-for") || "local").split(",")[0].trim();
  if (tropDeQuestions(ip)) {
    return erreur(request, 429, "Beaucoup de questions d'un coup : réessayez dans quelques minutes.");
  }

  let corps;
  try {
    corps = await request.json();
  } catch {
    return erreur(request, 400, "Requête illisible.");
  }
  const messages = lireMessages(corps);
  if (!messages) return erreur(request, 400, "Question vide ou historique invalide.");

  const systeme = PROFIL + (await faitsPertinents(messages));

  // Limite gratuite dépassée (429) : on attend le délai indiqué par l'API, puis on réessaie (2 fois max).
  const appeler = () => fetch(f.url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cle}`,
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      },
      body: JSON.stringify({
        model: process.env.JOSEPH_MODEL || f.modele,
        messages: [{ role: "system", content: systeme }, ...messages],
        max_tokens: 700, // inclut le court raisonnement interne des modèles qui réfléchissent
        temperature: 0.2, // réponses stables, pas d'improvisation
        stream: true,
        ...(process.env.JOSEPH_MODEL ? {} : f.options),
      }),
      signal: AbortSignal.timeout(60_000),
    });
  let reponse;
  try {
    for (let essai = 0; ; essai++) {
      reponse = await appeler();
      if (reponse.status !== 429 || essai === 2) break;
      const attente = Math.min(Number(reponse.headers.get("retry-after")) || 2, 8);
      await new Promise((r) => setTimeout(r, attente * 1000 + 200));
    }
  } catch (e) {
    console.error("[joseph] réseau", e?.message ?? e);
    return erreur(request, 502, `Impossible de joindre ${f.nom}. Réessayez dans un instant.`);
  }
  if (!reponse.ok) {
    console.error(`[joseph] ${f.nom}`, reponse.status, (await reponse.text()).slice(0, 300));
    return erreur(request, reponse.status === 429 ? 429 : 502, messageErreur(f, reponse.status));
  }

  // L'API renvoie un flux SSE (« data: {...} ») : on n'en garde que le texte.
  const encodeur = new TextEncoder();
  const flux = new ReadableStream({
    async start(controller) {
      const ecrire = (texte) => controller.enqueue(encodeur.encode(texte));
      const decodeur = new TextDecoder();
      let tampon = "";
      let fin = null;
      try {
        for await (const morceau of reponse.body) {
          tampon += decodeur.decode(morceau, { stream: true });
          const lignes = tampon.split("\n");
          tampon = lignes.pop();
          for (const ligne of lignes) {
            const donnees = ligne.trim();
            if (!donnees.startsWith("data:")) continue;
            const json = donnees.slice(5).trim();
            if (json === "[DONE]") continue;
            const choix = JSON.parse(json).choices?.[0];
            if (typeof choix?.delta?.content === "string") ecrire(choix.delta.content);
            if (choix?.finish_reason) fin = choix.finish_reason;
          }
        }
        if (fin === "length") ecrire(" […]");
      } catch (e) {
        console.error("[joseph] flux", e?.message ?? e);
        ecrire("\n\n[Joseph a perdu le fil. Réessayez dans un instant.]");
      } finally {
        controller.close();
      }
    },
  });

  return new Response(flux, {
    headers: {
      ...entetesCors(request),
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Accel-Buffering": "no",
    },
  });
}
