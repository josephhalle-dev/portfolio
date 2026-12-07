# Portfolio — Joseph Hallé

Site statique (HTML, Tailwind, three.js). Étudiant Eugenia School, recherche de stage Data & IA (juin–août 2027).

Inclut une étude de cas personnelle sur Maisons du Monde, à partir de données publiques, sans lien avec l’entreprise.

## Styles (Tailwind)

Les classes Tailwind sont compilées dans `assets/site.css`. Après avoir ajouté ou changé des classes dans `index.html`, régénérer le fichier :

```
npx tailwindcss@3.4.16 -c tailwind.config.js -i tw/input.css -o assets/site.css --minify
```

## Agent « Joseph » (entretien IA)

Fenêtre « Entretien avec Joseph » en bas à droite : un recruteur pose ses questions, l'IA répond comme Joseph, uniquement à partir des faits du portfolio.

- `api/joseph.js` : la route `/api/joseph` (appelle Groq, Gemini ou Mistral selon la clé remplie dans `.env`, garde la clé côté serveur, limite 20 questions / 10 min par visiteur).
- `api/_profil.js` : tout ce que Joseph sait et ses consignes. **C'est ce fichier qu'on modifie** pour ajouter un fait.
- `assets/joseph.js` + `assets/joseph.css` : la fenêtre sur le site.

Lancer en local (remplace `python3 -m http.server 8080`) :

```
cp .env.example .env   # puis remplir UNE clé : GROQ_API_KEY (gratuite), GEMINI_API_KEY ou MISTRAL_API_KEY
npm run dev            # http://localhost:8080
```

En ligne : GitHub Pages ne sait pas exécuter `api/joseph.js`. Sur la version GitHub Pages, la fenêtre affiche « Joseph est hors ligne » avec l'email. Pour l'activer en ligne, déployer le dossier sur Vercel (la route `/api/joseph` y fonctionne telle quelle), ajouter la même clé (ex. `GROQ_API_KEY`) dans les variables d'environnement Vercel, puis mettre l'URL complète dans `<meta name="joseph-api">` de `index.html`.

### Base de faits (Supabase)
Projet Supabase `joseph-portfolio` (organisation abotis, Paris). Table `faits` : un fait par ligne, avec sa catégorie, sa source et sa fiabilité.
À chaque question, `api/joseph.js` appelle `chercher_faits(question)`, qui renvoie les 5 faits confirmés les plus proches, ajoutés au profil de `api/_profil.js`.
- Ajouter ou corriger un fait : Supabase → Table Editor → `faits`.
- `fiabilite = a_confirmer` : jamais envoyé à Joseph (liste des points à compléter).
- Variables : `SUPABASE_URL` et `SUPABASE_PUBLISHABLE_KEY` (dans `.env` et sur Vercel). Sans elles, Joseph répond avec son seul profil.
