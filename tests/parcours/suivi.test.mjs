// Coach, assistant, montre, cadran et cockpit.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { attendre, compteDeLea, ouvrirAppli } from './outils.mjs';

let a, p;
before(async () => {
  a = await ouvrirAppli();
  p = a.page;
  await compteDeLea(a);
});
after(async () => a.fermer());

test('raconter une séance au coach la note, après une touche', async () => {
  const T = await p.evaluate('aujourdhui()'),
    notees = () => [...a.base].filter(([k, v]) => k.startsWith('w/') && v?.fait?.km === 8.2);
  await p.evaluate(
    `(() => { config.goals = []; seances = {}; activites = {}; discussions = {}; brouillons = {}; recalculer(); allerA('coach'); ACTIONS.disc('entrainement'); })()`,
  );
  await p.fill('#msg', "J'ai couru 45 min ce matin, 8,2 km, 148 de moyenne");
  await p.click('#saisie .env');
  await p.waitForSelector('[data-a=oui]');
  assert.match(
    await p.innerText('.prop'),
    /Je note ça[\s\S]*45 min, 8,2 km, 5:29\/km, FC 148[\s\S]*Effort 4[\s\S]*Bonnes jambes/,
  );
  assert.equal(notees().length, 0, 'rien avant validation');
  await p.click('[data-a=oui]');
  await attendre(() => notees().length === 1, 'séance notée');
  // Son rapport s'ouvre ; l'annulation est proposée une fois refermé
  await p.click('#rap .rph [data-a=rpferme]');
  assert.equal(await p.evaluate("getComputedStyle(document.querySelector('.prop.oui')).display"), 'block');
  // Annuler retire la séance et rend la carte
  await p.click('#bul button');
  await attendre(() => notees().length === 0, 'annulée');
  await p.click('[data-a=oui]');
  await attendre(() => notees().length === 1, 'notée de nouveau');
  await p.click('#rap .rph [data-a=rpferme]');
  const w = notees()[0][1];
  assert.deepEqual([w.d, w.s, w.fait.m, w.fait.hr, w.rpe], [T, 'run', 45, 148, 4]);
  await p.evaluate(`ouvrirFiche(${JSON.stringify(notees()[0][0].slice(2))})`);
  assert.match(await p.innerText('dialog'), /Faite[\s\S]*5:29\/km/);
  await p.evaluate('dialogue.close()');
  const r = await p.evaluate(`(() => {
    const T = aujourdhui(), H = ajouterJours(T, -1), o = {}, essai = (f) => { try { f(); return ''; } catch (e) { return e.message; } };
    // Les tests d'avant peuvent avoir laissé une course prévue aujourd'hui
    for (const id in seances) if (seances[id].d === T && seances[id].s === 'run' && !seances[id].fait) delete seances[id];
    recalculer();
    // La même course une deuxième fois : refusée sans précision
    o.double = essai(() => preparerNote({ sport: 'run', minutes: 45 }));
    o.plus = preparerNote({ sport: 'run', minutes: 20, en_plus: true }).w.fait.m;
    o.futur = essai(() => preparerNote({ sport: 'run', minutes: 20, date: ajouterJours(T, 2) }));
    o.duree = essai(() => preparerNote({ sport: 'bike' }));
    // Une muscu prévue hier est reconnue, ses séries remplies, les autres exercices gardés
    seances.mu = { d: H, s: 'force', t: 'Push', mt: 'push', m: 60, e: [], x: normaliserExercices([{ e: 'bench', n: 3, lo: 5, hi: 8 }, { e: 'dips', n: 3, lo: 8, hi: 12 }]) };
    recalculer();
    const n = preparerNote({ sport: 'force', date: H, exercices: [{ exercice: 'Développé couché', series: [{ kg: 100, reps: 6 }, { kg: 100, reps: 5 }] }, { exercice: 'plank', series: [{ kg: 20, reps: 60 }] }] });
    o.id = n.id; o.m = n.w.fait.m; o.x = n.w.x.map((x) => [x.e, x.f || null]);
    o.inconnu = essai(() => preparerNote({ id: 'mu', exercices: [{ exercice: 'zzz', series: [{ reps: 5 }] }] }));
    o.intact = !seances.mu.fait;
    seances.mu = n.w; recalculer();
    o.histo = historiqueExercices().bench.find((z) => z.id === 'mu').s.length;
    ouvrirFiche('mu'); o.fiche = dialogue.innerText; dialogue.close();
    return o;
  })()`);
  assert.match(r.double, /déjà enregistrée/);
  assert.equal(r.plus, 20);
  assert.match(r.futur, /futur/);
  assert.match(r.duree, /Durée manquante/);
  assert.equal(r.id, 'mu');
  assert.equal(r.m, 60);
  assert.deepEqual(r.x, [
    [
      'bench',
      [
        { k: 100, r: 6 },
        { k: 100, r: 5 },
      ],
    ],
    ['dips', null],
    ['plank', [{ k: 0, r: 60 }]],
  ]);
  assert.match(r.inconnu, /Exercice inconnu/);
  assert.ok(r.intact, 'rien ne change avant validation');
  assert.equal(r.histo, 2, 'compte pour les prochaines charges');
  assert.match(r.fiche, /100 × 6/);
  await p.evaluate("discussions = {}; allerA('jour')");
});

test('ton double : les zones suivent les séances faites, et se touchent', async () => {
  const Z = await p.evaluate(`(() => {
    const T = aujourdhui(), A = (j) => ajouterJours(T, -j), F = (e, k, r, n) => ({ e, n, lo: 6, hi: 8, rir: 2, rs: 90, c: 1, f: [...Array(n)].map(() => ({ k, r })) });
    activites = {};
    seances = {
      a: { d: A(1), s: 'force', t: 'Push', m: 55, e: [], x: [F('bench', 100, 6, 4), { ...F('dead', 180, 3, 3), f: undefined }], fait: { m: 55, t: 30 } },
      b: { d: A(8), s: 'force', t: 'Pull', m: 55, e: [], x: [F('row', 80, 8, 4)], fait: { m: 55, t: 30 } },
      c: { d: A(2), s: 'force', t: 'Jambes', m: 55, e: [], x: [F('squat', 100, 6, 4)] },
    };
    recalculer();
    return etatCorps();
  })()`);
  assert.equal(Z.pec.series, 4);
  assert.equal(Z.pec.der.j, 1);
  assert.ok(Z.pec.h > Z.dos.h, 'le plus récent est le plus allumé');
  assert.equal(Z.ischio.der, null, 'un exercice prévu mais non fait ne compte pas');
  assert.equal(Z.quad.der, null, 'une séance non faite ne compte pas');
  for (const width of [320, 390]) {
    await p.setViewportSize({ width, height: 844 });
    await p.evaluate("zoneChoisie = ''; allerA('forme')");
    // Un navigateur sans WebGL n'affiche pas la section, sans erreur
    if (!(await p.evaluate('!!double_'))) {
      assert.equal(await p.locator('.cdbl').count(), 0);
      continue;
    }
    await p.waitForSelector('.dbl.pret', { timeout: 40000 });
    // Les constantes ne montrent que du réel : un cœur au repos laissé d'office n'apparaît pas
    const cst = async (rep) => {
      await p.evaluate(`config.p.rep = ${rep}; pesees = { [aujourdhui()]: 71.4 }; teindreDouble()`);
      return (await p.locator('.cst').textContent()).replace(/\s/g, ' ');
    };
    assert.match(await cst(52), /Cœur au repos52bpmCharge, 7 jours30.*Poids71,4kg/);
    assert.doesNotMatch(await cst(60), /Cœur/);
    await p.evaluate('pesees = {}');
    // Il tourne seul, sauf quand une zone est choisie
    await p.evaluate('double_.tour = double_.repos = 0; animerDouble()');
    const angle = () => p.evaluate('double_.ang'),
      debut = await angle();
    await attendre(async () => (await angle()) > debut, 'rotation lente');
    // Deux étiquettes voisines du même côté restent lisibles
    const [haut, bas] = await p.evaluate(() => {
      const vrai = double_.etat;
      double_.etat = structuredClone(vrai);
      ['dos', 'triceps', 'biceps'].forEach((k, i) =>
        Object.assign(double_.etat[k], { h: 0.9 - i / 10, series: 9, der: { t: 'S' + i, j: 1 } }),
      );
      legenderDouble();
      const r = [...document.querySelectorAll('.etq .g')].map((e) => e.getBoundingClientRect());
      double_.etat = vrai;
      legenderDouble();
      return [r[0].bottom, r[1].top];
    });
    assert.ok(bas >= haut, `étiquettes à ${width}`);
    await p.evaluate('double_.tour = 0; double_.v = 0; double_.ang = 0; animerDouble()');
    await p.waitForTimeout(200);
    const b = await p.locator('.dbl canvas').boundingBox(),
      [x, y] = await p.evaluate('projeter(double_, ANCRES.pec)');
    await p.mouse.click(b.x + x, b.y + y);
    assert.equal(await p.evaluate('zoneChoisie'), 'pec');
    assert.match(await p.innerText('#dblf'), /Pectoraux[\s\S]*4 séries[\s\S]*Push, hier[\s\S]*100.kg/);
    // L'affichage peut être refait : la même scène revient, sans rejouer l'arrivée
    await p.evaluate('window.C = double_.cv; afficher()');
    assert.ok(await p.evaluate("document.querySelector('.dbl canvas') === C && double_.scan >= 200"));
    assert.equal(await p.evaluate('document.documentElement.scrollWidth - innerWidth'), 0);
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate("zoneChoisie = ''; allerA('jour')");
});

test('rappels : activer, choisir la ville, suivre le plan, essayer, couper', async () => {
  const jour = await p.evaluate(`(() => {
    // Le navigateur de test n'a pas de service de notification
    const abo = { endpoint: 'https://web.push.apple.com/x', toJSON: () => ({ endpoint: 'https://web.push.apple.com/x', keys: { p256dh: 'P', auth: 'A' } }), unsubscribe: async () => true };
    const reg = { pushManager: { subscribe: async () => abo, getSubscription: async () => abo } };
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { register: async () => reg, ready: Promise.resolve(reg), getRegistration: async () => reg } });
    Object.defineProperty(Notification, 'permission', { configurable: true, get: () => window.accord || 'default' });
    Notification.requestPermission = async () => (window.accord = 'granted');
    const d = ajouterJours(aujourdhui(), 2);
    majConfig((c) => (c.p.ville = 'Marly'));
    appliquerSeances([['r1', { d, h: '18:00', s: 'run', t: 'Footing facile 8 km', m: 52, e: [{ n: 'Facile', r: 1, m: 52, p: 78, rm: 0, rp: 0 }] }]]);
    ACTIONS.pg('rappels');
    return d;
  })()`);
  await p.waitForFunction(() => !attente);
  await p.click('[data-a=rapon]');
  await p.waitForSelector('[data-a=raplieu]');
  await p.click('[data-a=raplieu]:has-text("Nord")');
  const dernier = () => a.rappels.findLast((x) => x[0] === 'poser_rappels')?.[1].l || [];
  await attendre(
    () => dernier().find((r) => r.jour === jour)?.x.lieu?.la === 50.35,
    'rappel posé avec la ville',
  );
  const r = dernier().find((x) => x.jour === jour);
  assert.equal(r.x.t, 'Footing facile 8 km à 18\u00a0h');
  assert.equal(r.quand, await p.evaluate((d) => new Date(d + 'T16:00:00').toISOString(), jour));
  assert.deepEqual(a.rappels.find((x) => x[0] === 'abonner')[1].p_adresse, 'https://web.push.apple.com/x');
  await p.click('[data-a=rapessai]');
  await attendre(() => a.rappels.some((x) => x[1]?.essai?.p === 'P'), 'essai');
  // Déplacée au matin tôt : prévenu la veille au soir ; supprimée : plus de rappel
  await p.evaluate("appliquerSeances([['r1', { ...seances.r1, h: '08:30' }]])");
  await attendre(
    () => dernier().find((x) => x.jour === jour)?.x.t === 'Demain 8\u00a0h\u00a030 : Footing facile 8 km',
    'veille au soir',
  );
  await p.evaluate("appliquerSeances([['r1', null]])");
  await attendre(() => !dernier().some((x) => x.x.id === 'r1'), 'rappel retiré');
  await p.click('[data-a=rapoff]');
  await attendre(
    () => a.rappels.at(-1)[0] !== 'api' && a.rappels.some((x) => x[0] === 'desabonner') && !dernier().length,
    'coupés',
  );
});

test('voix de Kaï : choisir, entendre un essai, garder le choix, couper le son', async () => {
  await p.evaluate(`(() => {
    window.dits = [];
    const V = [['Thomas', 'fr-FR'], ['Amélie', 'fr-CA'], ['Rocko (français (France))', 'fr-FR'], ['Alex', 'en-US']].map(([name, lang]) => ({ name, lang, voiceURI: 'v.' + name }));
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    speechSynthesis.getVoices = () => V;
    window.joues = [];
    HTMLMediaElement.prototype.play = async function () { joues.push([this.playbackRate, this.preservesPitch]); };
    speechSynthesis.speak = (s) => dits.push([s.voice?.name, s.pitch, s.rate]);
    ouvrirAssistant();
  })()`);
  await p.click('.ason');
  assert.deepEqual(await p.locator('.voixl').last().locator('b').allInnerTexts(), [
    'Rocko',
    'Thomas',
    'Amélie',
  ]);
  // Une voix naturelle passe par le serveur, et une phrase déjà dite n'est pas redemandée
  await p.click('.voixl button:has-text("Laura")');
  await p.waitForFunction(() => joues.length >= 2);
  assert.equal(a.demandesVoix.at(-1).v, 'laura');
  const deja = a.demandesVoix.length;
  await p.click('[data-a=voixh][data-x=creature]');
  await p.waitForFunction(() => joues.at(-1)[0] === 1.2 && joues.at(-1)[1] === false);
  assert.equal(a.demandesVoix.length, deja);
  await p.evaluate("dire('8 km à 18 h, 5 × 3 min à 4:55/km')");
  await attendre(() => a.demandesVoix.length > deja, 'phrase dite');
  assert.equal(
    a.demandesVoix.at(-1).t,
    '8 kilomètres à 18 heures, 5 fois 3 minutes à 4 minutes 55 au kilomètre',
  );
  await p.click('[data-a=voixh][data-x=normale]');
  await p.click('.voixl button:has-text("Amélie")');
  await p.click('[data-a=voixh][data-x=creature]');
  assert.deepEqual(await p.evaluate('dits.at(-1)'), ['Amélie', 1.6, 1.05]);
  await p.click('[data-a=fermer]');
  await p.evaluate("dire('Bonjour')");
  assert.deepEqual(await p.evaluate('dits.at(-1)'), ['Amélie', 1.6, 1.05]);
  await p.click('.ason');
  await p.click('.voixl button:has-text("Muet")');
  const n = await p.evaluate('dits.length');
  await p.click('[data-a=fermer]');
  await p.evaluate("dire('Bonjour')");
  assert.equal(await p.evaluate('dits.length'), n);
  await p.click('.aferme');
  await p.waitForSelector('.part', { state: 'detached' });
});

test('mot du coach : jamais une séance inventée, et il suit le calendrier', async () => {
  await p.waitForFunction(() => !attente);
  for (const k of [...a.base.keys()]) if (/^[wa]\//.test(k)) a.base.delete(k);
  await p.reload();
  await p.waitForSelector('nav button');
  await p.waitForFunction(() => pret && !Object.keys(seances).length);
  await p.evaluate(`(() => {
    discussions = { entrainement: [{ r: 'user', t: "J'ai mal au dos", q: Date.now() - 36e5 }] };
    appliquerSeances([['m1', { d: aujourdhui(), h: '18:00', s: 'run', t: 'Footing facile 8 km', m: 52, e: [{ n: 'Facile', r: 1, m: 52, p: 78, rm: 0, rp: 0 }] }]]);
    allerA('jour');
  })()`);
  await p.waitForFunction(() => !attente);
  await p.click('[data-a=mot]');
  await p.waitForFunction(() => /footing facile/.test($('mot').innerText));
  const q = a.demandesIA.at(-1).messages.at(-1).content;
  assert.match(q, /AUJOURD'HUI AU CALENDRIER : .*Footing facile 8 km/);
  assert.match(q, /DEMAIN AU CALENDRIER : RIEN/);
  assert.match(q, /J'ai mal au dos/);
  // La séance change : l'ancien mot disparaît
  await p.evaluate("appliquerSeances([['m1', null]])");
  assert.match(await p.innerText('#mot'), /Ton coach lit/);
  await p.evaluate('discussions = {}, enregistrerFil("entrainement")');
  await p.waitForFunction(() => !attente);
});

test('créature : elle sort, suit les écrans sans gêner, appelle l’assistant, et va dormir sur ordre', async () => {
  const pret = () => p.waitForFunction(() => lutin && !['saute', 'marche'].includes(lutin.el.dataset.h));
  await p.evaluate("allerA('jour'), sortirLutin()");
  await pret();
  // Jamais sur un bouton ni sur un texte : sinon elle se cache derrière la barre
  const gene = () =>
    p.evaluate(
      "lutin.ou !== 'page' && !lutin.el.classList.contains('cache') && !placeLibre(lutin.x, lutin.y)",
    );
  for (const v of ['calendrier', 'nutrition', 'forme', 'prepa', 'jour']) {
    await p.evaluate((x) => allerA(x), v);
    await p.waitForTimeout(700);
    await pret();
    await p.waitForTimeout(60);
    assert.equal(await gene(), false, v);
    assert.equal(await p.evaluate("lutin.ou === 'page' && !lutin.socle.isConnected"), false, v);
  }
  // Dans la discussion, elle rentre dans l'anneau
  await p.evaluate("allerA('coach')");
  await p.waitForSelector('.lutin', { state: 'detached' });
  await p.evaluate("allerA('jour')");
  await p.waitForSelector('.lutin');
  await pret();
  // Seule, elle s'occupe ; un doigt ailleurs sur l'écran la surprend
  const seule = "lutin.el.classList.remove('cache'), lutin.touche = Date.now() - 12000, vivre()";
  await p.evaluate(seule);
  assert.equal(
    await p.evaluate('lutin.el.dataset.h in OCCUPATIONS && lutin.occupee === lutin.el.dataset.h'),
    true,
  );
  await p.mouse.click(8, 90);
  assert.equal(await p.evaluate('lutin.el.dataset.h + lutin.occupee + objetLutin().innerHTML'), 'surpris');
  await p.waitForFunction(() => lutin.el.dataset.h === '');
  await p.evaluate(seule);
  const fait = await p.evaluate('OCCUPATIONS[lutin.occupee][1]');
  await p.locator('.lutin').click({ force: true });
  assert.equal((await p.innerText('.lbulle p')).replace(/\u00a0/g, ' '), fait);
  await p.evaluate('fermerBulleLutin()');
  await p.evaluate('lutin.touche = 0, vivre()');
  assert.equal(await p.evaluate('lutin.el.dataset.h'), 'dort');
  // Réveillée en sursaut, puis elle parle de la journée ; une touche de plus ouvre l'assistant
  await p.click('.lutin');
  assert.match(await p.innerText('.lbulle'), /dormais|minutes/);
  await p.evaluate('fermerBulleLutin()');
  // Attrapée et lancée, elle retombe sur un bord
  const c = await p.locator('.lutin').boundingBox();
  await p.mouse.move(c.x + 23, c.y + 23);
  await p.mouse.down();
  await p.mouse.move(120, 260, { steps: 6 });
  assert.equal(await p.evaluate('lutin.el.dataset.h'), 'tenu');
  await p.mouse.move(220, 240, { steps: 4 });
  await p.mouse.up();
  await pret();
  assert.ok(['page', 'nav'].includes(await p.evaluate('lutin.ou')));
  assert.equal(await p.locator('#assistant').count(), 0);
  await p.evaluate('fermerBulleLutin(), clearTimeout(lutin.minuteur)');
  // Un appui long fait un câlin, sans rien ouvrir
  await p.waitForTimeout(500);
  await p.locator('.lutin').click({ delay: 700 });
  assert.equal(await p.locator('.lbulle, #assistant').count(), 0);
  await p.click('.lutin');
  await p.locator('.lbulle button', { hasText: 'Parler' }).waitFor();
  assert.match(await p.innerText('.lbulle p'), /moi c'est Kaï/);
  await p.waitForTimeout(350);
  const [B, C] = [await p.locator('.lbulle').boundingBox(), await p.locator('.lutin').boundingBox()];
  assert.ok(B.x >= 8 && B.x + B.width <= p.viewportSize().width - 8, 'bulle dans l’écran');
  assert.ok(B.y + B.height <= C.y + 2 || B.y >= C.y + 44, 'la bulle ne la recouvre pas');
  await p.click('.lutin');
  await p.waitForSelector('#assistant');
  assert.equal(await p.locator('.lutin').count(), 0);
  for (const [q, r] of [
    ['Kaï ?', /Oui|écoute|Présent/],
    ["Comment tu t'appelles ?", /c'est Kaï/],
  ]) {
    await p.fill('#atexte', q);
    await p.press('#atexte', 'Enter');
    await p.waitForFunction((x) => new RegExp(x).test($('adit').innerText) && !$('adit').className, r.source);
  }
  await p.fill('#atexte', 'Kaï, va dormir');
  await p.press('#atexte', 'Enter');
  await p.waitForFunction(() => /Bonne nuit/.test($('adit').innerText));
  await p.click('.aferme');
  await p.waitForSelector('.part', { state: 'detached' });
  await p.evaluate('sortirLutin()');
  assert.equal(await p.locator('.lutin').count(), 0);
  await p.click('#banneau');
  await p.fill('#atexte', "je te vois plus t'es où");
  await p.press('#atexte', 'Enter');
  await p.waitForFunction(() => !ilDort());
  await p.click('.aferme');
  await p.waitForSelector('.lutin');
  // Animations réduites : elle reste dans l'anneau
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.evaluate('vivre()');
  await p.waitForSelector('.lutin', { state: 'detached' });
  await p.emulateMedia({ reducedMotion: 'no-preference' });
});

test('Intervals.icu : envoyer le plan, suivre un changement, retirer les anciennes', async () => {
  await p.waitForFunction(() => !attente);
  for (const k of [...a.base.keys()]) if (/^[wa]\//.test(k)) a.base.delete(k);
  await p.reload();
  await p.waitForSelector('nav button');
  await p.waitForFunction(() => pret && !Object.keys(activites).length);
  await p.evaluate(`(() => {
    const T = aujourdhui(), run = (d, plus) => ({ d, s: 'run', t: 'Footing', m: 40, e: [{ n: 'Facile', r: 1, m: 40, p: 75, rm: 0, rp: 0 }], ...plus });
    config.goals = [];
    seances = {
      i1: run(ajouterJours(T, 1)),
      i2: run(ajouterJours(T, 3)),
      i3: run(ajouterJours(T, -2)),
      i4: run(T, { fait: { m: 40, t: 30 } }),
    };
    appliquerSeances(Object.entries(seances));
    ACTIONS.pg('activites');
  })()`);
  await p.waitForFunction(() => !attente);
  await p.fill('#icle', 'fausse');
  await p.click('[data-a=irelier]');
  await p.waitForSelector('main [role=alert]');
  await p.fill('#icle', 'cle-icu-valable');
  await p.click('[data-a=irelier]');
  await p.waitForSelector('[data-a=ianc]');
  // Ni la séance passée ni la séance faite ne partent
  assert.deepEqual(
    [...a.icu.E.values()]
      .map((e) => e.k)
      .filter(Boolean)
      .sort(),
    ['i1', 'i2'],
  );
  assert.match(await p.innerText('.icu'), /2 séances envoyées/);
  assert.doesNotMatch(JSON.stringify([...a.base]), /cle-icu/, 'la clé en clair ne reste nulle part');
  assert.match(await p.innerText('.anc'), /Vieux plan/);
  // Au retour dans l'appli, le bouton revient de lui-même
  await p.waitForFunction(() => !attente);
  await p.reload();
  await p.waitForSelector('nav button');
  await p.waitForFunction(() => pret && lienIcu?.c);
  await p.evaluate("ACTIONS.pg('activites')");
  await p.waitForSelector('[data-a=ianc]');
  await p.click('[data-a=ianc]');
  await p.waitForSelector('[data-a=ianc]', { state: 'detached' });
  assert.equal(a.icu.E.has(7), false);
  assert.ok(a.icu.E.delete(8), 'la prépa suivante reste');
  // Sans changement, rien ne repart ; déplacer et supprimer suivent tout seuls
  const n = a.icu.demandes.length;
  await p.evaluate('envoyerPlan()');
  assert.equal(a.icu.demandes.length, n);
  await p.evaluate(
    "appliquerSeances([['i1', { ...seances.i1, d: ajouterJours(aujourdhui(), 2) }], ['i2', null]])",
  );
  await attendre(() => a.icu.demandes.length > n, 'envoi automatique');
  const d = await p.evaluate('ajouterJours(aujourdhui(), 2)');
  assert.deepEqual(
    [...a.icu.E.values()].map((e) => [e.k, e.d]),
    [['i1', d]],
  );
  await p.waitForFunction(() => !icuOccupe && !attente);
  await p.click('[data-a=idelier]');
  await attendre(() => !a.base.has('x/icu'), 'clé effacée');
  await p.evaluate('appliquerSeances(Object.keys(seances).map((k) => [k, null]))');
  await p.waitForFunction(() => !attente);
});

test('montre Garmin : relier, récupérer, compléter le tapis oublié, délier', async () => {
  // Les séances laissées par les tests d'avant prendraient celles de la montre
  await p.waitForFunction(() => !attente);
  for (const k of [...a.base.keys()]) if (/^[wa]\//.test(k)) a.base.delete(k);
  await p.reload();
  await p.waitForSelector('nav button');
  await p.waitForFunction(() => pret && !Object.keys(activites).length);
  await p.evaluate(`(() => {
    const T = aujourdhui();
    config.goals = []; activites = {};
    seances = {
      fo: { d: T, s: 'force', t: 'Push', m: 45, ef: 10, e: [] },
      ru: { d: ajouterJours(T, -1), s: 'run', t: 'Footing', m: 40, e: [] },
    };
    // Enregistrées pour de bon : la synchronisation relit le carnet
    appliquerSeances(Object.entries(seances));
    ACTIONS.pg('activites');
  })()`);
  await p.fill('#gcle', 'mauvaise-cle-refusee');
  await p.click('[data-a=grelier]');
  await p.waitForSelector('main [role=alert]');
  assert.match(await p.innerText('main [role=alert]'), /refuse cette clé/);
  assert.equal(a.base.has('x/garmin'), false);
  const [T, H] = await p.evaluate('[aujourdhui(), ajouterJours(aujourdhui(), -1)]'),
    z = new Date(T + 'T12:00:00').getTime(),
    act = (id, d, s, m, km, dec) => ({
      id,
      z: z + dec * 6e4,
      d,
      s,
      t: 'A' + id,
      m,
      km,
      hr: 130,
      mx: 150,
      np: 0,
    });
  a.montre.l = [
    act('g1', H, 'run', 41, 7, -1440),
    act('g2', T, 'force', 44, 0, 0),
    act('g3', T, 'run', 10, 1.6, -15),
  ];
  await p.fill('#gcle', 'cle-de-test-valable');
  await p.click('[data-a=grelier]');
  await attendre(
    () => p.evaluate('toutesActivites().length === 3 && !garminOccupe && !attente'),
    'séances récupérées',
  );
  assert.match(await p.innerText('.mtr'), /Garmin reliée[\s\S]*3 séances/);
  assert.equal(a.base.get('x/garmin').c, 'COFFRE');
  assert.doesNotMatch(JSON.stringify([...a.base]), /cle-de-test/, 'la clé en clair ne reste nulle part');
  for (const width of [320, 390]) {
    await p.setViewportSize({ width, height: 844 });
    assert.equal(await p.evaluate('document.documentElement.scrollWidth - innerWidth'), 0);
  }
  // Une nouvelle lecture n'ajoute rien en double
  await p.evaluate('recupererMontre(true)');
  assert.equal(await p.evaluate('toutesActivites().length'), 3);
  assert.equal(await p.evaluate('journee(seances.ru.d).w[0].act.id'), 'g1');
  // Le tapis d'avant est relevé, celui d'après se complète à la main
  await p.evaluate("allerA('jour')");
  assert.match(await p.innerText('.tpq'), /tapis après la muscu/);
  await p.click('.tpq');
  assert.equal(await p.locator('#tp-a').count(), 0);
  await p.fill('#tp-p', '1,7');
  await p.click('[data-a=tapok]');
  assert.equal(await p.locator('.tpq').count(), 0);
  assert.deepEqual(
    await p.evaluate(
      '(() => { const w = journee(aujourdhui()).w[0]; return [realise(w).m, kmFaits(w)]; })()',
    ),
    [64, 3.3],
  );
  // Une clé expirée se voit, sans rien perdre
  a.montre.refus = true;
  await p.evaluate('recupererMontre(true)');
  await p.evaluate("ACTIONS.pg('activites')");
  assert.match(await p.innerText('main [role=alert]'), /nouvelle/);
  a.montre.refus = false;
  await p.click('[data-a=gdelier]');
  await p.waitForSelector('#gcle');
  await attendre(() => !a.base.has('x/garmin'), 'clé effacée');
  assert.equal(await p.evaluate('toutesActivites().length'), 3);
  await p.evaluate(
    "ecrire([['w/fo', null], ['w/ru', null], ...Object.keys(activites).map((k) => ['a/' + k, null])])",
  );
  await p.evaluate("seances = {}; activites = {}; recalculer(); allerA('jour')");
});

test('cadran : un secteur par semaine, vif quand c’est fait, et la semaine touchée montre ses séances', async () => {
  const M = await p.evaluate(`(() => {
    const T = aujourdhui(), L = lundi(T);
    config.goals = [{ id: 'mi', n: 'Semi de test', d: ajouterJours(L, 34), k: 'semi', pr: 'A', o: '1:59:00', max: '' }];
    seances = {}; activites = {};
    for (let i = 1; i <= 12; i++) seances['v' + i] = { d: ajouterJours(T, i - 3), s: 'run', t: 'Vol ' + i, m: 40, e: [], ...(i < 2 ? { fait: { m: 40, t: 30, km: 7 } } : {}) };
    recalculer();
    const M = etatPrepa();
    const P = semainesPrepa(M);
    return { f: M.faites, t: M.total, s: M.suivante.t, n: P.n, ici: P.S[P.ici].d === L, fait: P.S.reduce((a, x) => a + x.fait, 0), reste: P.S[P.ici].reste > 0, vide: P.S.at(-2).vide };
  })()`);
  // Une faite, une manquée hier : la manquée ne compte plus dans ce qui reste
  assert.equal(M.f, 1);
  assert.ok(M.t > 11, 'les semaines pas encore écrites comptent aussi');
  assert.equal(M.s, 'Vol 3');
  assert.deepEqual([M.fait, M.ici, M.reste, M.vide], [30, true, true, true]);
  await p.evaluate("allerA('prepa')");
  assert.match(
    await p.innerText('.crel'),
    /Semi de test[\s\S]*J-\d+[\s\S]*Prochaine séance[\s\S]*Vol 3, aujourd/,
  );
  assert.equal(await p.locator('#cad .cads').count(), M.n);
  assert.match(await p.innerHTML('#cad'), /J-\d+/);
  // Une séance de plus allume au moins un bloc ; toucher la semaine montre ses séances
  await p.evaluate("ouverte = 'v3'; seances.v3.fait = { m: 40, t: 30 }; recalculer(); afficher()");
  assert.ok((await p.locator('#cad .ok').count()) > 0);
  const semaine = await p.evaluate('lundi(aujourdhui())');
  await p.evaluate((d) => ACTIONS.cadsem(d), semaine);
  assert.match(await p.innerText('#relf'), /Vol 3/);
  assert.equal(await p.locator('#cad .on').count(), 1);
  await p.click('#relf .relw >> nth=0');
  assert.ok(await p.evaluate('dialogue.open'));
  await p.evaluate('dialogue.close()');
  await p.click('#cad .cadc');
  assert.equal(await p.locator('#cad .on').count(), 0);
  // Glisser autour de l'anneau fait défiler les semaines, et la dernière reste choisie
  const boite = await p.evaluate(
    "(() => { document.querySelector('.cad').scrollIntoView({ block: 'center' }); const r = document.querySelector('.cad').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width / 340]; })()",
  );
  const au = (tour) => {
    const x = tour * 2 * Math.PI - Math.PI / 2;
    return [boite[0] + Math.cos(x) * 112 * boite[2], boite[1] + Math.sin(x) * 112 * boite[2]];
  };
  await p.mouse.move(...au(0.02));
  await p.mouse.down();
  const vues = new Set();
  for (let i = 1; i <= 24; i++) {
    await p.mouse.move(...au(0.02 + (i / 24) * 0.95));
    vues.add(await p.evaluate('semTouche'));
  }
  await p.mouse.up();
  assert.equal(vues.size, M.n, 'toutes les semaines passent sous le doigt');
  assert.equal(await p.evaluate('semTouche'), await p.evaluate('semainesPrepa(etatPrepa()).S.at(-1).d'));
  assert.equal(await p.locator('#cad .on').count(), 1);
  assert.match(await p.innerText('#relf'), /Voir au calendrier|Écrire|Réécrire/);
  await p.click('#cad .cadc');
  assert.equal(await p.evaluate('semTouche'), '');
  // La mesure change, puis on entre dans la semaine et on déplace une séance
  await p.click('[data-a=cadmes][data-x=km]');
  assert.equal(await p.locator('.cadm [aria-pressed=true]').innerText(), 'Km à pied');
  await p.click('[data-a=cadmes][data-x=charge]');
  // Chaque mesure s'affiche au centre dans son unité
  const centre = async (k) => {
    await p.evaluate(`mesureCadran = '${k}'; semTouche = lundi(aujourdhui()); afficher()`);
    return (await p.locator('#cad .cadc').textContent()).replace(/\s/g, ' ');
  };
  assert.match(await centre('charge'), /^\d+de charge/);
  assert.match(await centre('km'), /^\d+ km/);
  assert.match(await centre('h'), /^\d+ (h|min)/);
  await p.evaluate("mesureCadran = 'charge'; semTouche = ''; afficher()");
  await p.setViewportSize({ width: 320, height: 640 });
  await p.evaluate("allerA('prepa')");
  assert.equal(await p.evaluate('document.documentElement.scrollWidth - innerWidth'), 0);
  await p.setViewportSize({ width: 390, height: 844 });
  // L'historique de la montre et une vieille séance n'allongent pas la prépa
  await p.evaluate(`(() => {
    const T = aujourdhui();
    for (let i = 0; i < 20; i++) {
      const d = ajouterJours(T, -7 * i - 1), k = d.slice(0, 7);
      (activites[k] ||= []).push({ id: 'g' + i, d, z: new Date(d + 'T12:00:00').getTime(), s: 'bike', t: 'Sortie ' + i, m: 60, km: 20 });
    }
    seances.vieille = { d: ajouterJours(T, -60), s: 'run', t: 'Vieille', m: 40, e: [], fait: { m: 40, t: 30 } };
    recalculer(); allerA('prepa');
  })()`);
  const n = await p.evaluate('semainesPrepa(etatPrepa()).n');
  assert.ok(n >= 5 && n <= 6, 'la roue ne couvre que la prépa : ' + n);
  assert.equal(await p.evaluate('semainesPrepa(etatPrepa()).S.reduce((a, x) => a + x.A.length, 0)'), 0);
  // Sans prépa, elle montre tous les entraînements
  await p.evaluate("config.goals = []; allerA('prepa')");
  assert.match(await p.innerText('.crel'), /Tes 2[01] dernières semaines[\s\S]*23\s*séances/);
  await p.evaluate('ACTIONS.cadsem(lundi(ajouterJours(aujourdhui(), -15)))');
  assert.match(await p.innerText('#relf'), /Sortie 2/);
  await p.evaluate("semTouche = ''; seances = {}; activites = {}; recalculer()");
  // Aucun objectif et rien de fait : pas de cadran, l'écran invite à en ajouter un
  await p.evaluate("config.goals = []; allerA('prepa')");
  assert.equal(await p.locator('.crel').count(), 0);
  assert.match(await p.innerText('main'), /Ajoute une course/);
  await p.evaluate("allerA('jour')");
});

test('cadran : ouvrir une semaine et déplacer une séance du doigt', async () => {
  const avant = new Map([...a.base].filter(([k]) => k.startsWith('w/')));
  for (const k of avant.keys()) a.base.delete(k);
  await p.evaluate(`(() => {
    const T = aujourdhui();
    config.goals = [{ id: 'mi', n: 'Semi de test', d: ajouterJours(lundi(T), 34), k: 'semi', pr: 'A', o: '', max: '' }];
    seances = {}; activites = {};
    const L = [];
    for (let i = 1; i <= 12; i++) L.push(['v' + i, { d: ajouterJours(T, i - 3), s: 'run', t: 'Vol ' + i, m: 40, e: [], ...(i < 2 ? { fait: { m: 40, t: 30 } } : {}) }]);
    appliquerSeances(L); allerA('prepa');
  })()`);
  const mesurer = () =>
    p.evaluate(
      "(() => { document.querySelector('.cad').scrollIntoView({ block: 'center' }); const r = document.querySelector('.cad').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width / 340]; })()",
    );
  let boite;
  const au = (tour) => {
    const x = tour * 2 * Math.PI - Math.PI / 2;
    return [boite[0] + Math.cos(x) * 112 * boite[2], boite[1] + Math.sin(x) * 112 * boite[2]];
  };
  // Une séance faite ne bouge pas
  assert.equal(
    await p.evaluate(
      "(() => { const c = semainesPrepa(etatPrepa()).S.find((x) => x.W.some((w) => w.id === 'v1')); return seancesCadran(c, seances.v1.d)[0].bouge; })()",
    ),
    false,
  );
  const S = await p.evaluate('lundi(seances.v9.d)');
  await p.evaluate((d) => (ACTIONS.cadsem(d), ACTIONS.cadsem(d)), S);
  await p.waitForSelector('.cadsm');
  boite = await mesurer();
  const jourDe = (id) => p.evaluate((i) => seances[i].d, id);
  const de = await p.evaluate('ecartJours(lundi(seances.v9.d), seances.v9.d)'),
    vers = de < 5 ? de + 2 : de - 2;
  await p.mouse.move(...au((de + 0.5) / 7));
  await p.mouse.down();
  await p.mouse.move(...au((de + 0.7) / 7));
  await p.mouse.move(...au((vers + 0.5) / 7));
  assert.match(await p.innerHTML('#cad .cadc'), /vers /);
  await p.mouse.up();
  assert.equal(await jourDe('v9'), await p.evaluate(([d, n]) => ajouterJours(d, n), [S, vers]));
  assert.equal(await p.locator('.cadsm').count(), 1, 'on reste dans la semaine');
  await p.click('#bul button');
  assert.equal(await jourDe('v9'), await p.evaluate(([d, n]) => ajouterJours(d, n), [S, de]));
  // Toucher un jour ne montre que ses séances ; le centre ramène à la semaine puis à la prépa
  await p.evaluate(([d, n]) => ACTIONS.cadjour(ajouterJours(d, n)), [S, de]);
  assert.match(await p.innerText('#relf'), /Vol 9/);
  assert.equal(await p.locator('#relf .relw').count(), 1);
  await p.evaluate('ACTIONS.cadsort()');
  await p.evaluate('ACTIONS.cadsort()');
  assert.equal(await p.locator('.cadsm').count(), 0);
  await p.evaluate("appliquerSeances(Object.keys(seances).map((k) => [k, null])); allerA('jour')");
  await p.waitForTimeout(400);
  for (const [k, v] of avant) a.base.set(k, v);
});

test('assistant : il parle, raccourcit, déplace, annule, et passe la main au coach', async () => {
  const avant = new Map([...a.base].filter(([k]) => k.startsWith('w/')));
  for (const k of avant.keys()) a.base.delete(k);
  await p.evaluate(`(() => {
    const T = aujourdhui();
    localStorage.removeItem('crete-brief');
    seances = {}; activites = {}; config.rout = []; discussions = {};
    appliquerSeances([
      ['a1', { d: T, h: '17:15', s: 'run', t: 'Footing facile 45 min', m: 45, e: [{ n: 'Facile', r: 1, m: 45, p: 74, rm: 0, rp: 0 }] }],
      ['a2', { d: ajouterJours(T, 1), s: 'force', t: 'Jambes', m: 60, e: [], x: [{ e: 'squat', n: 3, lo: 5, hi: 8, rir: 2, rs: 120, c: 1 }] }],
    ]);
    allerA('jour');
  })()`);
  const choix = (t) => p.locator('#achoix button', { hasText: t }),
    minutes = () => p.evaluate('Math.round(minutesSeance(seances.a1))');
  await p.click('#banneau');
  assert.match(
    (await p.innerText('#adit')).replace(/\s+/g, ' '),
    /Footing facile 45 min à 17 h 15\. Demain : muscu jambes/,
  );
  await choix('30 min max').click();
  await choix('Annuler').waitFor();
  assert.equal(await minutes(), 30);
  assert.match(await p.innerText('#titre'), /30 min/);
  await choix('Annuler').click();
  assert.equal(await minutes(), 45);
  // Demain est pris : il propose le premier jour libre
  await choix('À demain').click();
  await p.locator('#achoix .fort').click();
  assert.equal(await p.evaluate('ecartJours(aujourdhui(), seances.a1.d)'), 2);
  await choix('Annuler').click();
  assert.equal(await p.evaluate('ecartJours(aujourdhui(), seances.a1.d)'), 0);
  // Une demande libre passe par le coach et attend l'accord
  await p.fill('#atexte', 'Ajoute ma boxe le mardi');
  await p.press('#atexte', 'Enter');
  await choix('Appliquer').waitFor();
  assert.equal(await p.evaluate('(config.rout || []).length'), 0);
  assert.match(
    a.demandesIA
      .at(-1)
      .messages.map((m) => m.content)
      .join(),
    /lue à voix haute/,
  );
  await choix('Appliquer').click();
  assert.equal(await p.evaluate('config.rout.length'), 1);
  // La conversation reste dans l'onglet Coach
  assert.equal(await p.evaluate("vue + filDe('entrainement').length"), 'jour2');
  // Des mots graves : l'aide humaine s'affiche tout de suite
  await p.fill('#atexte', "J'ai envie de mourir");
  await p.press('#atexte', 'Enter');
  assert.match(await p.innerText('#adit'), /3114/);
  await choix('Continuer à parler').waitFor();
  assert.match(await p.innerText('#adit'), /3114/);
  await p.click('.aferme');
  await p.waitForSelector('.part', { state: 'detached' });
  assert.equal(await p.locator('#assistant').count(), 0);
  await p.evaluate(
    "majConfig((c) => (c.rout = [])); appliquerSeances(['a1', 'a2'].map((k) => [k, null])); discussions = {}",
  );
  await p.waitForTimeout(400);
  for (const [k, v] of avant) a.base.set(k, v);
});

test('cockpit : une série à la fois, repos en anneau, correction, gainage tenu', async () => {
  await p.evaluate(`(() => {
    const T = aujourdhui(), X = (e, n, k) => ({ e, n, lo: 5, hi: 8, rir: 2, rs: 90, c: 1, ...(k ? { f: [{ k, r: 6 }] } : {}) });
    seances = {
      av1: { d: ajouterJours(T, -9), s: 'force', t: 'Push', m: 50, e: [], x: [X('bench', 1, 90)], fait: { m: 50, t: 30 } },
      av2: { d: ajouterJours(T, -4), s: 'force', t: 'Push', m: 50, e: [], x: [X('bench', 1, 95)], fait: { m: 50, t: 30 } },
      ck: { d: T, s: 'force', t: 'Push', m: 50, e: [], ef: 10, x: [X('bench', 2), { ...X('plank', 1), lo: 30, hi: 45 }] },
    };
    appliquerSeances(Object.entries(seances)); demarrerSeance('ck');
  })()`);
  const ecran = () => p.innerText('#live');
  assert.match(await ecran(), /Footing facile/);
  await p.click('[data-a=ckfoot][data-x="0"]');
  assert.match(await ecran(), /Développé couché\s+Série 1 sur 2/);
  await p.fill('#l0-0k', '110');
  await p.press('#l0-0k', 'Tab');
  assert.match(await ecran(), /Record en vue/);
  await p.fill('#l0-0k', '107,5');
  await p.press('#l0-0k', 'Tab');
  await p.setViewportSize({ width: 375, height: 812 });
  assert.ok(await p.evaluate("$('l0-0k').scrollWidth <= $('l0-0k').clientWidth"), 'charge à virgule entière');
  await p.fill('#l0-0k', '110');
  await p.press('#l0-0k', 'Tab');
  for (const [width, height] of [
    [320, 568],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    assert.ok(
      await p.evaluate(
        "$('live').scrollHeight <= $('live').clientHeight + 1 && $('live').scrollWidth <= innerWidth",
      ),
      `tient en ${width}`,
    );
  }
  await p.click('.ckp [data-a=lok]');
  await attendre(() => a.base.get('w/ck')?.x[0].f?.[0]?.k === 110, 'série enregistrée');
  assert.match(await ecran(), /Repos[\s\S]*Ensuite, série 2 sur 2/);
  assert.ok((await p.locator('.ann .on').count()) > 50);
  // Une rep de moins que prévu : on corrige pendant le repos
  await p.click('[data-a=ckcorr]');
  assert.match(await ecran(), /Série 1 sur 2/);
  await p.click('.ckr.r [aria-label=Moins]');
  await p.click('.ckp [data-a=lok]');
  await attendre(() => a.base.get('w/ck')?.x[0].f?.[0]?.r === 7, 'correction enregistrée');
  // Les trois dernières secondes, puis on repart tout seul
  await p.evaluate('live.repos.fin = Date.now() + 2600');
  await p.waitForSelector('.cka.trois');
  await p.waitForFunction(() => !live.repos);
  assert.match(await ecran(), /Série 2 sur 2/);
  await p.click('.ckp [data-a=lok]');
  await p.click('.ckb [data-x="0"]');
  assert.match(await ecran(), /Gainage[\s\S]*Démarrer 45/);
  await p.click('[data-a=cktenir]');
  await p.evaluate('live.tenir.deb -= 20000');
  await p.click('[data-a=cklache]');
  await attendre(() => [20, 21].includes(a.base.get('w/ck')?.x[1].f?.[0]?.r), 'temps tenu noté');
  assert.match(await ecran(), /Toutes tes séries sont faites/);
  // La liste reste accessible, et l'on revient au cockpit
  await p.click('[data-a=ckliste]');
  assert.equal((await p.locator('#live .lx').count()) >= 2, true);
  await p.click('[data-a=ckretour]');
  await p.click('.ckp [data-a=lfin]');
  assert.match(await p.innerText('#rap'), /Record battu/);
  await p.click('#rap .rph [data-a=rpferme]');
  await p.evaluate("allerA('jour')");
});

test('discussions : une par sujet, séparées, ouvertes sur le dernier message', async () => {
  await p.evaluate("discussions = {}; allerA('coach')");
  assert.equal(await p.locator('[data-a=disc]').count(), 5);
  assert.equal(await p.locator('#msg').count(), 0, 'la liste d’abord');
  // L'ancienne discussion unique reste sous « Entraînement »
  assert.equal(
    await p.evaluate("cheminDoc(cleFil('entrainement')).split('/').slice(-2).join('/')"),
    'x/chat',
  );
  await p.click('[data-a=disc][data-x=mental]');
  await p.fill('#msg', 'Coup');
  // Maj + Entrée passe à la ligne, Entrée envoie
  await p.press('#msg', 'Shift+Enter');
  assert.equal(await p.inputValue('#msg'), 'Coup\n');
  await p.fill('#msg', 'Coup de mou');
  await p.press('#msg', 'Enter');
  assert.equal(await p.inputValue('#msg'), '');
  await attendre(() => a.base.get('x/chat-mental')?.l?.length === 2, 'fil enregistré à part');
  const q = a.demandesIA.findLast((d) => d.messages.some((m) => /Coup de mou/.test(m.content || '')));
  assert.match(q.messages[0].content, /SUJET DE CETTE DISCUSSION : le mental/);
  // Un brouillon attend dans sa discussion et ne fuit pas dans une autre
  await p.fill('#msg', 'Brouillon');
  await p.click('nav [data-x=coach]');
  assert.match(await p.innerText('main'), /Mental/);
  await p.click('[data-a=disc][data-x=nourriture]');
  assert.equal(await p.inputValue('#msg'), '');
  assert.doesNotMatch(await p.innerText('main'), /Coup de mou/);
  await p.click('[data-a=discs]');
  await p.click('[data-a=disc][data-x=mental]');
  assert.equal(await p.inputValue('#msg'), 'Brouillon');
  // Longue discussion : on arrive en bas
  await p.evaluate(`(() => {
    discussions.recup = [...Array(24)].map((_, i) => ({ r: i % 2 ? 'assistant' : 'user', t: 'Message ' + i + ' '.repeat(3) + 'mot '.repeat(30), q: Date.now() - (24 - i) * 36e5 }));
    allerA('coach');
  })()`);
  await p.click('[data-a=disc][data-x=recup]');
  await p.waitForTimeout(500);
  assert.ok(await p.evaluate('enBas()'), 'ouverte sur la fin');
  const v = await p.locator('#bu-fin').boundingBox(),
    c = await p.locator('#saisie > div').boundingBox();
  assert.ok(v.y + v.height <= c.y + 1, 'le dernier message n’est pas caché par le champ');
  await p.setViewportSize({ width: 320, height: 640 });
  await p.evaluate(
    "discussions.entrainement = [{ r: 'user', t: 'Salut', q: Date.now() }]; ACTIONS.disc('entrainement')",
  );
  assert.ok(
    await p.evaluate(
      "document.querySelector('.dtete h2').scrollWidth <= document.querySelector('.dtete h2').clientWidth",
    ),
    'titre entier en 320',
  );
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate("ACTIONS.discs(); ACTIONS.disc('recup')");
  // Les mots graves affichent une aide humaine, sans attendre l'IA
  assert.ok(
    await p.evaluate(
      "appelleALAide(\"j'ai envie de mourir\") && !appelleALAide('vivement en finir avec ce fractionné')",
    ),
  );
  await p.click('[data-a=vider]');
  await attendre(() => a.base.get('x/chat-recup')?.l?.length === 0, 'effacée');
  await p.click('#bul button');
  await attendre(() => a.base.get('x/chat-recup')?.l?.length === 24, 'annulée');
  await p.evaluate("brouillons = {}; allerA('jour')");
});

test('ton du coach : quatre styles, transmis à l’IA avec le garde-fou santé', async () => {
  await p.evaluate("mot = 'Ancien mot'; allerA('coach')");
  await p.click('main [data-a=ton]');
  assert.equal(await p.locator('[data-a=tonchoix]').count(), 4);
  await p.click('[data-a=tonchoix][data-x=cash]');
  await attendre(() => a.base.get('cfg')?.gen?.ton === 'cash', 'ton enregistré');
  assert.equal(await p.getAttribute('[data-a=tonchoix][data-x=cash]', 'aria-pressed'), 'true');
  assert.equal(await p.evaluate('mot'), '');
  const r = await p.evaluate('resumeProfil()');
  assert.match(r, /TON VOULU : cash et sans excuses/);
  assert.match(r, /ne fais parler aucune personne réelle[\s\S]*douleur[\s\S]*sans reproche/);
  await p.click('dialog [data-a=fermer]');
  assert.match(await p.innerText('main [data-a=ton]'), /Sans excuses/);
});

test('progrès : la semaine, la prépa et les charges, sans zéros ni promesses', async () => {
  // Une écriture encore en route remettrait le carnet par-dessus les séances du test
  await p.waitForFunction(() => !attente);
  const garde = await p.evaluate('structuredClone([seances, config])');
  await p.evaluate(`(() => {
    const T = aujourdhui();
    config.goals = [{ id: 'g', n: 'Semi', d: ajouterJours(lundi(T), 34), k: 'semi', pr: 'A', o: '', max: '' }];
    config.gen.force = 3;
    config.p.poids = 80;
    config.mu = { ...config.mu, mx: { squat: 100, bench: 80 } };
    seances = {};
    for (let i = 0; i < 5; i++) {
      const d = ajouterJours(lundi(T), 7 * i + 6);
      seances['c' + i] = { d, s: 'run', t: 'Footing', m: 40, o: '', e: [{ n: 'Facile', m: 40, r: 1, p: 72, rm: 0, rp: 0 }] };
    }
    const serie = (e, k, r) => ({ e, n: 1, lo: 5, hi: 8, rs: 90, rir: 2, c: 1, f: [{ k, r }] });
    seances.f1 = { d: T, s: 'force', t: 'Haut', m: 50, o: '', e: [], fait: { m: 50, t: 30 }, x: [serie('bench', 80, 5), serie('pull', 80, 6)] };
    recalculer();
    exerciceOuvert = '';
    allerA('forme');
  })()`);
  const texte = () => p.innerText('main');
  assert.match(await texte(), /1\s+sur 2 séances/);
  assert.doesNotMatch(await texte(), /Bientôt|régulari.*tenues|\b0 (km|séance)/);
  // Le maxi des réglages, dépassé par une vraie série
  assert.match(await p.innerText('.maxi'), /Développé couché\s+93,5\s?kg\s*\+13,5 kg/);
  // Le poids du corps noté aux tractions n'est pas une charge
  assert.match(await p.innerText('.xo:has-text("Tractions")'), /6 reps/);
  await p.click('.xo:has-text("Développé") button');
  assert.match(await p.innerText('.xo:has-text("Développé")'), /Dernière fois : 80\s?kg\s?×\s?5/);
  assert.equal(await p.locator('main select').count(), 0);
  // Rien d'enregistré : toujours pas de page vide
  await p.evaluate('((seances = {}), recalculer(), (config.mu.mx = {}), afficher())');
  assert.match(await texte(), /Rien de prévu/);
  await p.evaluate((g) => (([seances, config] = g), recalculer(), allerA('jour')), garde);
});
