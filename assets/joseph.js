// Agent « Joseph » : fenêtre d'entretien branchée sur /api/joseph.
// Adresse de l'API : <meta name="joseph-api" content="…"> dans index.html
// (par défaut /api/joseph, c'est-à-dire le même serveur que le site).
(function () {
  var API = (document.querySelector('meta[name="joseph-api"]') || {}).content || '/api/joseph';
  var EMAIL = 'josephhalle@hotmail.com';
  var QUESTIONS = [
    'Pourquoi le conseil Data & IA ?',
    'Racontez-moi votre étude Maisons du Monde.',
    'Comment cadrez-vous un besoin métier ?',
    'Quelles sont vos disponibilités ?'
  ];
  var ACCUEIL = "Bonjour. Je suis Joseph, ou plutôt sa version IA, nourrie de ce portfolio. " +
    "Posez-moi vos questions d'entretien\u00a0: parcours, projets, méthode, disponibilités.";

  var historique = []; // { role: 'user' | 'assistant', content }
  var enCours = false;

  function el(tag, attrs, texte) {
    var n = document.createElement(tag);
    for (var k in attrs || {}) n.setAttribute(k, attrs[k]);
    if (texte != null) n.textContent = texte;
    return n;
  }

  // ---------- Construction ----------
  var trigger = el('button', { type: 'button', class: 'jo-trigger', 'aria-haspopup': 'dialog', 'aria-controls': 'jo-panel' });
  trigger.innerHTML = '<span class="n" aria-hidden="true">J</span><span class="t"><span><span class="dot" aria-hidden="true"></span>Entretien avec Joseph</span><small>Posez vos questions de recruteur</small></span>';

  var panel = el('section', { id: 'jo-panel', class: 'jo-panel', role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'jo-title' });
  panel.innerHTML =
    '<header class="jo-head">' +
      '<span class="n" aria-hidden="true">J</span>' +
      '<div class="t"><p class="jo-label">Entretien · stage Data &amp; IA 2027</p><h2 id="jo-title">Joseph Hallé vous répond</h2></div>' +
      '<button type="button" class="jo-close" aria-label="Fermer l\'entretien">×</button>' +
    '</header>' +
    '<div class="jo-log" aria-live="polite"></div>' +
    '<div class="jo-suggest"></div>' +
    '<form class="jo-form">' +
      '<label for="jo-input" class="sr-only" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Votre question</label>' +
      '<textarea id="jo-input" rows="1" maxlength="800" placeholder="Votre question de recruteur…"></textarea>' +
      '<button type="submit" class="jo-send">Envoyer</button>' +
    '</form>' +
    '<p class="jo-foot">Réponses générées par IA à partir de ce portfolio. Pour un vrai entretien&nbsp;: <a href="mailto:' + EMAIL + '">' + EMAIL + '</a></p>';

  document.body.appendChild(trigger);
  document.body.appendChild(panel);

  var log = panel.querySelector('.jo-log');
  var suggest = panel.querySelector('.jo-suggest');
  var form = panel.querySelector('.jo-form');
  var input = panel.querySelector('textarea');
  var send = panel.querySelector('.jo-send');

  function ajouter(qui, texte, classe) {
    var entry = el('div', { class: 'jo-entry ' + (qui === 'Joseph' ? 'is-joseph' : 'is-recruteur') + (classe ? ' ' + classe : '') });
    entry.appendChild(el('span', { class: 'who' }, qui === 'Joseph' ? 'Joseph —' : 'Vous —'));
    var p = el('p', { class: 'txt' }, texte);
    entry.appendChild(p);
    log.appendChild(entry);
    log.scrollTop = log.scrollHeight;
    return { entry: entry, p: p };
  }

  ajouter('Joseph', ACCUEIL);
  QUESTIONS.forEach(function (q) {
    var b = el('button', { type: 'button', class: 'jo-chip' }, q);
    b.addEventListener('click', function () { poser(q); });
    suggest.appendChild(b);
  });

  // ---------- Ouverture / fermeture ----------
  function ouvrir() {
    document.documentElement.classList.add('jo-open');
    trigger.setAttribute('aria-expanded', 'true');
    setTimeout(function () { input.focus(); }, 60);
  }
  function fermer() {
    document.documentElement.classList.remove('jo-open');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.focus();
  }
  trigger.addEventListener('click', ouvrir);
  panel.querySelector('.jo-close').addEventListener('click', fermer);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && document.documentElement.classList.contains('jo-open')) fermer();
  });
  // Le défilement dans la fenêtre ne doit pas faire défiler la page (Lenis).
  log.setAttribute('data-lenis-prevent', '');
  input.setAttribute('data-lenis-prevent', '');

  // ---------- Saisie ----------
  input.addEventListener('input', function () {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 128) + 'px';
  });
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); }
  });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    poser(input.value);
  });

  // ---------- Question -> réponse en flux ----------
  async function poser(question) {
    question = (question || '').trim();
    if (!question || enCours) return;
    enCours = true;
    send.disabled = true;
    suggest.hidden = true;
    input.value = '';
    input.style.height = '';

    ajouter('Vous', question);
    historique.push({ role: 'user', content: question });
    var rep = ajouter('Joseph', '', 'is-wait');
    var texte = '';

    try {
      var res = await fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: historique })
      });
      if (res.status === 404 || res.status === 405) throw new Error('Failed to fetch');
      if (!res.ok) {
        var info = null;
        try { info = await res.json(); } catch (_) {}
        throw new Error((info && info.erreur) || 'Erreur ' + res.status);
      }
      var lecteur = res.body.getReader();
      var decodeur = new TextDecoder();
      while (true) {
        var part = await lecteur.read();
        if (part.done) break;
        texte += decodeur.decode(part.value, { stream: true });
        rep.p.textContent = texte;
        log.scrollTop = log.scrollHeight;
      }
      texte = texte.trim();
      if (!texte) throw new Error('Réponse vide.');
      historique.push({ role: 'assistant', content: texte });
    } catch (err) {
      historique.pop(); // la question sans réponse n'entre pas dans l'historique
      rep.entry.classList.add('is-error');
      rep.p.textContent = (err && err.message && err.message !== 'Failed to fetch')
        ? err.message
        : "Joseph est hors ligne pour l'instant. Écrivez-moi directement\u00a0: " + EMAIL;
    } finally {
      rep.entry.classList.remove('is-wait');
      enCours = false;
      send.disabled = false;
      input.focus();
    }
  }
})();
