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
  // Dossier des images de l'avatar, relatif à ce script (marche aussi sous /portfolio/ sur GitHub Pages).
  var IMG = new URL('joseph/', (document.currentScript && document.currentScript.src) || location.href).href;
  var CALME = window.matchMedia('(prefers-reduced-motion: reduce)');
  var LABEL = 'Entretien · stage Data &amp; IA 2027';
  // Une bulle par chapitre, une seule fois : chaque phrase reprend un fait du portfolio.
  var BULLES = {
    top: { texte: "Bonjour, je suis Joseph. Posez-moi vos questions d'entretien." },
    approche: { texte: 'Un modèle qui reste dans un notebook ne transforme rien. Je vous explique\u00a0?', question: "Pourquoi tenez-vous à ce qu'un outil data soit vraiment utilisé\u00a0?" },
    roles: { texte: 'Product Owner ou chef de projet\u00a0: je vous dis ce qui m’attire\u00a0?', question: "Qu'est-ce qui vous attire dans les rôles de Product Owner et de chef de projet Data & IA\u00a0?" },
    methode: { texte: 'La méthode QCOR en trente secondes\u00a0?', question: 'Expliquez-moi votre méthode QCOR.' },
    projets: { texte: '16 places par créneau à gérer. Je vous raconte le Bar à Teckels\u00a0?', question: 'Racontez-moi le projet du Bar à Teckels.' },
    'etude-de-cas': { texte: 'Ventes en ligne −41\u00a0% depuis 2021. Je vous raconte Maisons du Monde\u00a0?', question: 'Racontez-moi votre étude Maisons du Monde.' },
    hackathons: { texte: '24 à 48\u00a0h en équipe, puis un jury. On en parle\u00a0?', question: 'Comment travaillez-vous sous pression en hackathon\u00a0?' },
    competences: { texte: 'Cet agent fait partie de mes preuves en IA. Une question technique\u00a0?', question: 'Comment avez-vous construit cet agent\u00a0?' },
    contact: { texte: 'Une dernière question avant de m’écrire\u00a0?' }
  };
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

  // ---------- Avatar : portrait + paupières, suivi du regard, états ----------
  function avatar() {
    var a = el('span', { class: 'jo-av', 'aria-hidden': 'true' });
    a.innerHTML = '<span class="jo-av-suivi"><span class="jo-av-corps">' +
      '<img src="' + IMG + 'portrait.webp" alt="" width="320" height="320" decoding="async" draggable="false">' +
      '<img class="jo-av-lids" src="' + IMG + 'paupieres.webp" alt="" width="320" height="320" decoding="async" draggable="false">' +
      '</span></span>';
    return { el: a, suivi: a.firstChild, corps: a.firstChild.firstChild, x: 0, y: 0, r: 0, s: 1 };
  }

  // ---------- Construction ----------
  var trigger = el('button', { type: 'button', class: 'jo-trigger', 'aria-haspopup': 'dialog', 'aria-controls': 'jo-panel' });
  trigger.innerHTML = '<span class="n"></span><span class="t"><span><span class="dot" aria-hidden="true"></span>Entretien avec Joseph</span><small>Posez vos questions de recruteur</small></span>';

  var panel = el('section', { id: 'jo-panel', class: 'jo-panel', role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'jo-title' });
  panel.innerHTML =
    '<header class="jo-head">' +
      '<span class="n"></span>' +
      '<div class="t"><p class="jo-label">' + LABEL + '</p><h2 id="jo-title">Joseph Hallé vous répond</h2></div>' +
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

  var bulle = el('button', { type: 'button', class: 'jo-bulle' });
  bulle.innerHTML = '<span class="who">Joseph —</span><span class="txt"></span><span class="x" aria-hidden="true">×</span>';

  var avTrigger = avatar(), avPanel = avatar();
  trigger.querySelector('.n').appendChild(avTrigger.el);
  panel.querySelector('.n').appendChild(avPanel.el);
  var avatars = [avTrigger, avPanel];

  document.body.appendChild(bulle);
  document.body.appendChild(trigger);
  document.body.appendChild(panel);
  var label = panel.querySelector('.jo-label');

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
    cacherBulle();
    document.documentElement.classList.add('jo-open');
    jouer('salue');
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
  var finEcoute;
  input.addEventListener('input', function () {
    // Il vous écoute : il regarde ce que vous tapez, puis revient au repos après 1,5 s sans frappe.
    if (!enCours) {
      etat(input.value.trim() ? 'ecoute' : null, input.value.trim() ? 'Joseph vous écoute…' : null);
      clearTimeout(finEcoute);
      finEcoute = setTimeout(function () { if (etatCourant === 'ecoute') etat(null); }, 1500);
    }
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
    etat('reflechit', 'Joseph réfléchit…');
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
        if (etatCourant !== 'parle') etat('parle', 'Joseph répond…');
        rep.p.textContent = texte;
        log.scrollTop = log.scrollHeight;
      }
      texte = texte.trim();
      if (!texte) throw new Error('Réponse vide.');
      historique.push({ role: 'assistant', content: texte });
      etat(null); jouer('acquiesce');
    } catch (err) {
      etat(null); jouer('non');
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

  // ---------- États : repos, ecoute, reflechit, parle ----------
  var etatCourant = null;
  function etat(nom, texteLabel) {
    etatCourant = nom;
    avatars.forEach(function (a) {
      if (nom) a.el.setAttribute('data-etat', nom); else a.el.removeAttribute('data-etat');
    });
    label.innerHTML = texteLabel ? texteLabel : LABEL;
    label.classList.toggle('is-live', !!texteLabel);
    reveiller();
  }
  // Gestes ponctuels : salue (petit saut), acquiesce (hoche la tête), non (secoue la tête).
  function jouer(geste) {
    if (CALME.matches) return;
    avatars.forEach(function (a) {
      a.corps.classList.remove('g-salue', 'g-acquiesce', 'g-non');
      void a.corps.offsetWidth;
      a.corps.classList.add('g-' + geste);
    });
  }
  avatars.forEach(function (a) {
    a.corps.addEventListener('animationend', function (e) {
      if (/^jo-g-/.test(e.animationName)) a.corps.classList.remove('g-salue', 'g-acquiesce', 'g-non');
    });
  });

  // ---------- Clignement : toutes les 2,5 à 6 s, parfois double ----------
  function cligner() {
    if (!CALME.matches && !document.hidden) {
      avatars.forEach(function (a) { a.el.classList.add('cligne'); });
      setTimeout(function () { avatars.forEach(function (a) { a.el.classList.remove('cligne'); }); }, 130);
      if (Math.random() < .25) setTimeout(function () {
        avatars.forEach(function (a) { a.el.classList.add('cligne'); });
        setTimeout(function () { avatars.forEach(function (a) { a.el.classList.remove('cligne'); }); }, 120);
      }, 260);
    }
    setTimeout(cligner, 2500 + Math.random() * 3500);
  }
  setTimeout(cligner, 1800);

  // ---------- Regard : la tête se tourne vers le pointeur (ou vers ce qu'on tape) ----------
  var pointeur = null, boucle = 0;
  function cible(a) {
    var r = a.el.getBoundingClientRect();
    var cx = r.left + r.width / 2, cy = r.top + r.height * .35;
    var p = pointeur;
    if (etatCourant === 'ecoute') {
      var ri = input.getBoundingClientRect();
      p = { x: ri.left + Math.min(ri.width - 20, 16 + input.value.length * 7), y: ri.top + ri.height / 2 };
    } else if (etatCourant === 'reflechit') {
      p = { x: cx - 260, y: cy - 320 }; // regarde en l'air, sur le côté
    }
    if (!p || r.width === 0) return { x: 0, y: 0, r: 0, s: 1 };
    var dx = p.x - cx, dy = p.y - cy;
    var kx = Math.max(-1, Math.min(1, dx / 520)), ky = Math.max(-1, Math.min(1, dy / 520));
    var proche = Math.hypot(dx, dy) < 170 ? 1.05 : 1;
    return { x: kx * 5, y: ky * 4, r: kx * 7, s: proche };
  }
  function tick() {
    var bouge = false;
    avatars.forEach(function (a) {
      var c = cible(a);
      a.x += (c.x - a.x) * .12; a.y += (c.y - a.y) * .12;
      a.r += (c.r - a.r) * .12; a.s += (c.s - a.s) * .12;
      if (Math.abs(c.x - a.x) + Math.abs(c.y - a.y) + Math.abs(c.r - a.r) + Math.abs(c.s - a.s) * 50 > .05) bouge = true;
      a.suivi.style.transform = 'translate(' + a.x.toFixed(2) + '%,' + a.y.toFixed(2) + '%) rotate(' + a.r.toFixed(2) + 'deg) scale(' + a.s.toFixed(3) + ')';
    });
    boucle = bouge ? requestAnimationFrame(tick) : 0;
  }
  function reveiller() {
    if (!CALME.matches && !boucle) boucle = requestAnimationFrame(tick);
  }
  window.addEventListener('pointermove', function (e) { pointeur = { x: e.clientX, y: e.clientY }; reveiller(); }, { passive: true });
  window.addEventListener('pointerdown', function (e) { pointeur = { x: e.clientX, y: e.clientY }; reveiller(); }, { passive: true });
  document.documentElement.addEventListener('pointerleave', function () { pointeur = null; reveiller(); });
  trigger.addEventListener('pointerenter', function () { jouer('salue'); });

  // ---------- Bulles : Joseph commente le chapitre que vous lisez ----------
  var vues = {}, derniere = 0, minuteBulle, minuteChapitre, bulleQuestion = null;
  function montrerBulle(id) {
    var b = BULLES[id];
    if (!b || vues[id] || document.documentElement.classList.contains('jo-open')) return;
    if (Date.now() - derniere < 9000) return;
    vues[id] = true; derniere = Date.now();
    bulleQuestion = b.question || null;
    bulle.querySelector('.txt').textContent = b.texte;
    bulle.setAttribute('aria-label', 'Joseph : ' + b.texte + (b.question ? ' Poser cette question.' : ' Ouvrir l’entretien.'));
    // La pointe de la bulle vise le visage, quelle que soit la largeur du bouton.
    var rn = trigger.querySelector('.n').getBoundingClientRect(), rb = bulle.getBoundingClientRect();
    bulle.style.setProperty('--queue', Math.max(12, rn.left + rn.width / 2 - rb.left - 7) + 'px');
    bulle.classList.add('is-on');
    jouer('salue');
    clearTimeout(minuteBulle);
    minuteBulle = setTimeout(cacherBulle, 7000);
  }
  function cacherBulle() { clearTimeout(minuteBulle); bulle.classList.remove('is-on'); }
  bulle.addEventListener('click', function (e) {
    var q = bulleQuestion;
    if (e.target.classList.contains('x')) { cacherBulle(); return; }
    ouvrir();
    if (q) poser(q);
  });
  if ('IntersectionObserver' in window) {
    var obs = new IntersectionObserver(function (entrees) {
      entrees.forEach(function (en) {
        if (!en.isIntersecting) return;
        var id = en.target.id;
        clearTimeout(minuteChapitre);
        // Le visiteur doit rester un instant sur le chapitre : pas de bulle en plein défilement.
        minuteChapitre = setTimeout(function () { montrerBulle(id); }, id === 'top' ? 3500 : 1200);
      });
    }, { rootMargin: '-45% 0px -45% 0px' });
    Object.keys(BULLES).forEach(function (id) {
      var s = document.getElementById(id);
      if (s) obs.observe(s);
    });
  }
})();
