// Nutrition, calendrier, objectifs, poids et améliorations.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { MOTEUR, attendre, choisir, compteDeLea, ouvrirAppli } from './outils.mjs';

let a, p;
before(async () => {
  a = await ouvrirAppli();
  p = a.page;
  await compteDeLea(a);
});
after(async () => a.fermer());

// Dessine un code-barres EAN-13 et le fait passer pour l'image de l'appareil photo
const fausseCamera = (code) => {
  const L = [
      '0001101',
      '0011001',
      '0010011',
      '0111101',
      '0100011',
      '0110001',
      '0101111',
      '0111011',
      '0110111',
      '0001011',
    ],
    P = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'],
    inv = (b) => [...b].map((x) => 1 - x).join(''),
    d = [...code].map(Number);
  const bits =
    '101' +
    d
      .slice(1, 7)
      .map((x, i) => (P[d[0]][i] === 'L' ? L[x] : [...inv(L[x])].reverse().join('')))
      .join('') +
    '01010' +
    d
      .slice(7)
      .map((x) => inv(L[x]))
      .join('') +
    '101';
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 480;
  const x = c.getContext('2d');
  const dessiner = () => {
    x.fillStyle = '#eee';
    x.fillRect(0, 0, 640, 480);
    x.fillStyle = '#111';
    [...bits].forEach((b, i) => b === '1' && x.fillRect(130 + i * 4, 170, 4, 140));
  };
  dessiner();
  window.__image = () => x.getImageData(0, 0, 640, 480);
  if (c.captureStream) {
    setInterval(dessiner, 60);
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: async () => c.captureStream(15) },
    });
  }
};

test('calendrier : semaine, mois, jour choisi, rien ne déborde', async () => {
  await p.click('nav [data-x=calendrier]');
  assert.equal(await p.evaluate("document.querySelector('.bj .on').dataset.jour === aujourdhui()"), true);
  assert.equal(await p.locator('.bj button').count(), 7);
  await p.click('[data-a=cdec][data-x="1"]');
  assert.equal(await p.evaluate('mois === ajouterJours(aujourdhui(), 7)'), true);
  assert.equal(
    await p.evaluate("((mois = '2027-01-31'), (moisEntier = true), decalerBande(1))"),
    '2027-02-28',
    'fin de mois plus courte',
  );
  await p.evaluate('afficher()');
  assert.equal(await p.locator('.bj button').count(), 35);
  for (const width of [320, 375]) {
    await p.setViewportSize({ width, height: 700 });
    await p.waitForTimeout(300);
    const trop = await p.evaluate(() =>
      [...document.querySelectorAll('main *')]
        .filter(
          (e) =>
            e.getBoundingClientRect().right > innerWidth + 1 ||
            (e.id === 'btitre' && e.scrollWidth > e.clientWidth + 1),
        )
        .map((e) => e.outerHTML.slice(0, 90)),
    );
    assert.deepEqual(trop, [], `calendrier en ${width}`);
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);
  await p.evaluate("((moisEntier = false), ACTIONS.vue('calendrier'))");
});

test(
  'calendrier : balayer la bande, glisser une séance au doigt',
  { skip: MOTEUR !== 'chromium' },
  async () => {
    const cdp = await p.context().newCDPSession(p),
      doigt = (type, x, y) =>
        cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }),
      centre = (sel) =>
        p.evaluate((s) => {
          const r = document.querySelector(s).getBoundingClientRect();
          return [r.x + r.width / 2, r.y + r.height / 2];
        }, sel);
    const [T, id] = await p.evaluate(`(() => {
    const d = aujourdhui(), id = 'glisse1';
    appliquerSeances([[id, { id, d, s: 'run', t: 'À glisser', m: 30, e: [], o: '' }]]);
    return [d, id];
  })()`);
    await p.evaluate("ACTIONS.vue('calendrier')");
    await p.waitForTimeout(600);
    // Balayage vers la gauche : semaine suivante, sans choisir un jour par erreur
    let [x, y] = await centre('.bj button:nth-child(5)');
    await doigt('touchStart', x, y);
    for (let k = 1; k <= 6; k++) await doigt('touchMove', x - 20 * k, y);
    await doigt('touchEnd');
    assert.equal(await p.evaluate('mois === ajouterJours(aujourdhui(), 7)'), true);
    await p.evaluate("ACTIONS.vue('calendrier')");
    await p.waitForTimeout(600);
    // Appui long puis dépôt sur un autre jour de la semaine
    const vers = await p.evaluate(
      "[...document.querySelectorAll('.bj button')].map((b) => b.dataset.jour).find((d) => d !== aujourdhui())",
    );
    await p.evaluate(`document.querySelector('[data-glisse="${id}"]').scrollIntoView({ block: 'center' })`);
    await p.waitForTimeout(200);
    [x, y] = await centre(`[data-glisse="${id}"]`);
    const [x2, y2] = await centre(`[data-jour="${vers}"]`);
    await doigt('touchStart', x, y);
    await p.waitForTimeout(420);
    assert.ok(await p.$('.fantome'), 'séance tenue');
    for (let k = 1; k <= 8; k++) await doigt('touchMove', x + ((x2 - x) * k) / 8, y + ((y2 - y) * k) / 8);
    assert.equal(await p.getAttribute('.bj .vise', 'data-jour'), vers);
    await doigt('touchEnd');
    await attendre(() => a.base.get('w/' + id)?.d === vers, 'séance déposée');
    assert.equal(await p.$('.fantome'), null);
    assert.equal(await p.evaluate('dialogue.open'), false, 'pas de clic parasite');
    await p.click('#bul button');
    await attendre(() => a.base.get('w/' + id)?.d === T, 'déplacement annulé');
    // Un doigt qui part tout de suite fait défiler, sans rien prendre
    await p.evaluate("ACTIONS.vue('calendrier')");
    await p.waitForTimeout(400);
    await p.evaluate(`document.querySelector('[data-glisse="${id}"]').scrollIntoView({ block: 'center' })`);
    await p.waitForTimeout(200);
    [x, y] = await centre(`[data-glisse="${id}"]`);
    await doigt('touchStart', x, y);
    await doigt('touchMove', x, y - 30);
    await p.waitForTimeout(420);
    assert.equal(await p.$('.fantome'), null);
    await doigt('touchEnd');
    await p.evaluate(`appliquerSeances([['${id}', null]])`);
  },
);

test('objectif : créer, viser un temps, modifier, supprimer', async () => {
  const avant = await p.evaluate('structuredClone(config.goals)');
  await p.evaluate('majConfig((c) => (c.goals = []))');
  await attendre(() => a.base.get('cfg')?.goals?.length === 0, 'objectifs vidés');
  await p.evaluate('ouvrirObjectif()');
  assert.equal(await p.locator('dialog select').count(), 0, 'aucun menu déroulant');
  await p.click('[data-a=obfam][data-x=tri]');
  await p.click('[data-a=obfam][data-x=course]');
  await p.click('[data-a=obtype][data-x=semi]');
  await p.fill('[data-ob=n]', 'Semi de test');
  const jour = await p.evaluate('ajouterJours(aujourdhui(), 70)');
  await p.fill('[data-ob=d]', jour);
  assert.match(await p.innerText('.jj'), /Dans 70 jours/);
  await p.click('[data-a=obmode][data-x=temps]');
  await p.fill('[data-ob=th]', '1');
  await p.fill('[data-ob=tm]', '59');
  assert.match(await p.innerText('#oball'), /5:38/);
  await p.click('[data-a=obpas][data-x="-1"]');
  assert.equal(await p.inputValue('[data-ob=tm]'), '58');
  await p.click('[data-a=obpr][data-x=B]');
  assert.equal(await p.locator('[data-a=obvol]').count(), 0);
  for (const width of [320, 375]) {
    await p.setViewportSize({ width, height: 700 });
    const trop = await p.evaluate(() =>
      [...document.querySelectorAll('dialog *')]
        .filter((e) => !e.closest('.chips') && e.getBoundingClientRect().right > innerWidth + 1)
        .map((e) => e.outerHTML.slice(0, 90)),
    );
    assert.deepEqual(trop, [], `objectif en ${width}`);
    // Le temps entier tient entre les deux boutons
    assert.ok(
      await p.evaluate(() => {
        const [h, , s] = [...document.querySelectorAll('.chrono input')].map((c) =>
            c.getBoundingClientRect(),
          ),
          [moins, plus] = [...document.querySelectorAll('.chrono button')].map((c) =>
            c.getBoundingClientRect(),
          );
        return (
          h.left >= moins.right &&
          s.right <= plus.left &&
          [...document.querySelectorAll('.chrono input')].every((c) => c.scrollWidth <= c.clientWidth + 1)
        );
      }),
      `chrono en ${width}`,
    );
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.click('[data-a=obgarder]');
  const g = await p.evaluate('config.goals[0]');
  assert.deepEqual([g.n, g.d, g.k, g.pr, g.o, g.max], ['Semi de test', jour, 'semi', 'B', '1:58:00', '']);
  // Rouvrir puis enregistrer ne change rien
  await p.evaluate('ouvrirObjectif(config.goals[0].id)');
  await p.click('[data-a=obgarder]');
  assert.deepEqual(await p.evaluate('config.goals[0]'), g);
  // Sans nom, l'objectif prend celui de son type
  await p.evaluate('ouvrirObjectif()');
  await p.click('[data-a=obfam][data-x=hyrox]');
  await p.click('[data-a=obgarder]');
  assert.equal(await p.evaluate('config.goals[1].n'), 'HYROX');
  await p.evaluate('ouvrirObjectif(config.goals[1].id)');
  await p.click('[data-a=butsup]');
  if (await p.locator('[data-a=butsup2]').count()) await p.click('[data-a=butsup2][data-x=""]');
  assert.equal(await p.evaluate('config.goals.length'), 1);
  assert.deepEqual(
    await p.evaluate(
      "[['1:59:00','semi'],['48:30','10k'],['1:45','semi'],['Top 10','semi']].map(([t, k]) => lireChrono(t, k))",
    ),
    [7140, 2910, 6300, null],
  );
  await p.evaluate((l) => majConfig((c) => (c.goals = l)), avant);
});

test("fiche d'une séance : cibles, consignes, changement de jour", async () => {
  const id = await p.evaluate(`(() => {
    const d = ajouterJours(aujourdhui(), 3), id = nouvelId();
    appliquerSeances([[id, { id, d, s: 'run', t: '5 × 1000 m', m: 55, o: 'Stade Pierre Carous, Valenciennes.\\nDouleur au genou : stop. Régulier du premier au dernier.', e: [
      { n: 'Échauffement', m: 15, r: 1, p: 72, rm: 0, rp: 0 },
      { n: '1000 m à 5:05/km', m: 5, r: 5, p: 102, rm: 2, rp: 65 },
    ] }]]);
    ouvrirFiche(id);
    return id;
  })()`);
  assert.match(await p.innerText('.cib'), /5:05/);
  assert.deepEqual(await p.$$eval('.retenir li', (l) => l.map((x) => x.className)), [
    'lieu',
    'point',
    'alerte',
  ]);
  assert.equal(await p.$('dialog footer button'), null, 'rien à faire avant le jour J');
  // Une consigne de FC l'emporte sur la zone, pour l'effort facile seulement
  assert.deepEqual(
    await p.evaluate(`[
      ciblesSeance({ s: 'run', o: 'FC sous 145 bpm', e: [{ n: 'Facile', m: 20, r: 1, p: 72 }, { n: 'Vite', m: 0.3, r: 3, p: 92 }] })[1][1],
      ciblesSeance({ s: 'run', o: 'FC cible 140-155 bpm', e: [{ n: 'Facile', m: 20, r: 1, p: 72 }] })[1][1],
    ]`),
    ['< 145', '140–155'],
  );
  for (const width of [320, 375]) {
    await p.setViewportSize({ width, height: 700 });
    const trop = await p.evaluate(() =>
      [...document.querySelectorAll('dialog *')]
        .filter((e) => !e.closest('.jours') && !e.matches('input'))
        .filter(
          (e) =>
            e.getBoundingClientRect().right > innerWidth + 1 ||
            (e.matches('.cib b') && e.scrollWidth > e.clientWidth + 1),
        )
        .map((e) => e.outerHTML.slice(0, 90)),
    );
    assert.deepEqual(trop, [], `fiche en ${width}`);
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.click('[data-a=deplacer]');
  const cible = await p.evaluate('ajouterJours(aujourdhui(), 5)');
  await p.click(`[data-a=depl][data-x="${cible}"]`);
  await attendre(() => a.base.get('w/' + id)?.d === cible, 'séance déplacée');
  await p.evaluate(`appliquerSeances([['${id}', null]])`);
  assert.ok(
    await p.evaluate(
      "pucesJours({ d: ajouterJours(aujourdhui(), 60) }, 'depl').includes(ajouterJours(aujourdhui(), 62))",
    ),
    "jours autour d'une séance lointaine",
  );
});

test('nutrition : objectif, recherche, quantité, modification, annulation', async () => {
  await p.evaluate("allerA('nutrition')");
  await p.fill('#p-poids', '80');
  await p.press('#p-poids', 'Tab');
  await p.fill('#p-taille', '178');
  await p.press('#p-taille', 'Tab');
  await p.click('[data-a=nreg][data-x="sx|h"]');
  await p.click('[data-a=nreg][data-x="but|garder"]');
  await p.click('[data-a=ncreer]');
  await attendre(() => a.base.get('cfg').nut?.base > 1500, 'objectif enregistré');
  // Choisir son propre chiffre : trop bas il est refusé, sinon il compte aussitôt
  await p.click('.rond_[data-a=nobj]');
  await p.fill('#okcal', '900');
  assert.match(await p.innerText('#oeffet'), /1\s?500 kcal/);
  assert.equal(await p.locator('[data-a=nobjok]').isDisabled(), true);
  await p.fill('#okcal', '2340');
  await p.click('[data-a=nobjcomp][data-x="0"]');
  assert.equal(await p.inputValue('#okcal'), '2340');
  await p.click('[data-a=nobjok]');
  await attendre(
    () => a.base.get('cfg').nut.base === 2340 && a.base.get('cfg').nut.comp === 0,
    'objectif choisi',
  );
  assert.match(await p.innerText('.rond_[data-a=nobj]'), /2\s?340/);
  await p.evaluate('majConfig((c) => (c.nut.comp = 100))');
  await p.click('.rep_ [data-a=nplus][data-x=midi]');
  await p.fill('#nq', 'banane');
  await p.click('#nl [data-a=nchoix] >> nth=0');
  // Les calories ne prennent le fond d'aucune autre carte
  assert.match(
    await p.evaluate("getComputedStyle(document.querySelector('.val > div')).backgroundColor"),
    /, 0\)$/,
  );
  await p.click('[data-a=nport][data-x="120"]');
  await p.click('[data-a=nq][data-x="10"]');
  await p.click('[data-a=ngarder]');
  const jour = await p.evaluate('jourRepas()');
  await attendre(() => a.base.get('n/' + jour)?.r[0]?.q === 130, 'banane notée');
  assert.equal(a.base.get('n/' + jour).r[0].m, 'midi');
  assert.match(await p.textContent('.nh'), /restantes/);
  // Modifier, retirer, annuler
  await p.click('[data-a=nmodif]');
  await p.fill('#nqt', '90,5');
  await p.click('[data-a=ngarder]');
  await attendre(() => a.base.get('n/' + jour).r[0].q === 90.5, 'quantité modifiée');
  await p.click('[data-a=nmodif]');
  await p.click('[data-a=nsup]');
  await attendre(() => !a.base.has('n/' + jour), 'retirée');
  await p.click('#bul button');
  await attendre(() => a.base.get('n/' + jour)?.r.length === 1, 'annulée');
});

test('nutrition : après minuit, on note encore le dîner de la veille', async () => {
  const jour = await p.evaluate('aujourdhui()');
  // Horloge de la page : lendemain à l'heure voulue
  const heure = (h) =>
    p.evaluate(
      ([d, h]) => {
        window.VraieDate ??= Date;
        const t = new VraieDate(`${d}T${h}:00`);
        t.setDate(t.getDate() + 1);
        window.Date = class extends VraieDate {
          constructor(...a) {
            a.length ? super(...a) : super(+t);
          }
        };
      },
      [jour, h],
    );
  await heure('00:30');
  await p.evaluate("allerA('nutrition')");
  assert.equal(await p.innerText('.nj h2'), 'Hier');
  await p.click('.mode [data-a=nplus]');
  assert.equal(await p.getAttribute('[data-a=nrepas].on', 'data-x'), 'soir');
  await p.fill('#nq', 'banane');
  await p.click('#nl [data-a=nchoix] >> nth=0');
  await p.click('[data-a=ngarder]');
  await attendre(() => a.base.get('n/' + jour)?.r.some((x) => x.m === 'soir'), 'noté au dîner de la veille');
  // Rouverte au matin, l'appli passe seule à la nouvelle journée
  await heure('08:00');
  await p.evaluate("document.dispatchEvent(new Event('visibilitychange'))");
  assert.equal(await p.innerText('.nj h2'), "Aujourd'hui");
  assert.equal(await p.evaluate('jourNut === aujourdhui() && repasDuMoment()'), 'matin');
  await p.evaluate('Date = VraieDate');
  await p.evaluate("allerA('nutrition')");
  await p.evaluate(
    (d) =>
      noterRepas(
        d,
        repas[d].filter((x) => x.m !== 'soir'),
      ),
    jour,
  );
});

test('nutrition : le lecteur reconnaît un code-barres', async () => {
  await p.evaluate(fausseCamera, '3017620422003');
  assert.equal(await p.evaluate('lireCodeBarres(window.__image())'), '3017620422003');
});

test('nutrition : scanner un produit, avec alerte allergie', { skip: MOTEUR !== 'chromium' }, async () => {
  await p.evaluate("majConfig((c) => (c.nut.al = ['noisette']))");
  await p.evaluate("allerA('nutrition')");
  await p.click('main [data-a=nscan]');
  await p.waitForSelector('.alerte');
  assert.match(await p.textContent('.alerte'), /Contient : noisette/);
  assert.equal(await p.evaluate('camera'), null, 'caméra éteinte après lecture');
  await p.click('[data-a=ngarder]');
  const jour = await p.evaluate('jourRepas()');
  await attendre(
    () => a.base.get('n/' + jour).r.some((x) => x.c === '3017620422003' && x.q === 25),
    'produit noté',
  );
  // Produit inconnu : on le crée depuis l'étiquette
  await p.click('main [data-a=nscan]');
  await p.evaluate("arreterCamera(); codeTrouve('4000000000006')");
  await p.waitForSelector('#nc-n');
  await p.fill('#nc-n', 'Compote maison');
  await p.click('[data-a=ncree]');
  assert.match(await p.textContent('dialog [role=alert]'), /calories/);
  await p.fill('#nc-k', '60');
  await p.fill('#nc-g', '14,5');
  await p.click('[data-a=ncree]');
  await p.click('[data-a=ngarder]');
  await attendre(
    () => a.base.get('n/' + jour).r.some((x) => x.c === '4000000000006' && x.g === 14.5),
    'produit créé',
  );
});

test('nutrition : décrire un repas, rien ne déborde', async () => {
  await p.evaluate("allerA('nutrition')");
  await p.click('main [data-a=ndecrire]');
  await p.fill('#niat', '150 g de riz et 2 œufs');
  await p.click('[data-a=nia]');
  await p.click('[data-a=niaq][data-x="0|10"]');
  await p.click('[data-a=niaok]');
  const jour = await p.evaluate('jourRepas()');
  await attendre(() => a.base.get('n/' + jour).r.some((x) => x.ia && x.q === 160), 'repas estimé');
  assert.equal(a.demandesRepas.at(-1).texte, '150 g de riz et 2 œufs');
  const trop = () =>
    p.evaluate(() =>
      [...document.querySelectorAll(document.querySelector('dialog[open]') ? 'dialog *' : 'main *, nav *')]
        .filter((e) => !e.closest('.chips, .cam'))
        .filter((e) => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
        .map((e) => e.outerHTML.slice(0, 90)),
    );
  for (const l of [320, 375]) {
    await p.setViewportSize({ width: l, height: 720 });
    for (const v of ['jour', 'calendrier', 'nutrition', 'prepa', 'forme', 'coach']) {
      await p.evaluate(`allerA('${v}')`);
      await p.waitForTimeout(450);
      const coupe = await p.evaluate(() => {
        const nom = document.querySelector('nav .on span');
        return nom.scrollWidth > nom.clientWidth + 1;
      });
      assert.equal(coupe, false, `nom de l'onglet ${v} entier en ${l}`);
    }
    await p.evaluate("allerA('nutrition')");
    assert.deepEqual(await trop(), [], `journal en ${l}`);
    await p.evaluate("ACTIONS.pg('nutri')");
    assert.deepEqual(await trop(), [], `réglages en ${l}`);
    await p.evaluate("allerA('nutrition'); ACTIONS.nplus('soir')");
    assert.deepEqual(await trop(), [], `ajout en ${l}`);
    await p.click('#nl [data-a=nchoix] >> nth=0');
    assert.deepEqual(await trop(), [], `quantité en ${l}`);
    await p.evaluate('dialogue.close()');
  }
  await p.setViewportSize({ width: 390, height: 844 });
});

test('kaizen : choisir, noter chaque jour, bilan, garder', async () => {
  const lire = () => a.base.get('cfg')?.kz;
  await p.evaluate("majConfig((c) => delete c.kz); allerA('jour')");
  await p.click('[data-a=kaizen]');
  assert.equal(await p.locator('[data-a=kzchoix]').count(), 3);
  await p.click('[data-a=kzperso]');
  await p.fill('[data-kz=t]', 'Pas de café après 14 h');
  await p.fill('[data-kz=m]', 'mon sommeil');
  await p.click('[data-a=kzquand][data-x=jour]');
  assert.equal(await p.inputValue('[data-kz=t]'), 'Pas de café après 14 h');
  await p.click('[data-a=kzlancer]');
  await attendre(() => lire()?.c?.t === 'Pas de café après 14 h', 'test lancé');
  assert.equal(await p.locator('.ktr button').count(), 7);
  await p.click('dialog [data-a=fermer]');
  // Depuis l'accueil : deux touches
  await p.click('.kc [data-a=kzfait] >> nth=0');
  await p.click('.kc [data-a=kznote] >> nth=3');
  const T = await p.evaluate('jourRepas()');
  await attendre(() => JSON.stringify(lire()?.c?.n[T]) === '[1,4]', 'jour noté');
  assert.equal(await p.locator('.kc .kq').count(), 0, 'plus rien à noter');
  // Huit jours plus tard : bilan honnête
  await p.evaluate(`majKaizen((K) => {
    const T = jourRepas();
    Object.assign(K.c, { d: ajouterJours(T, -8), f: ajouterJours(T, -2), n: {} });
    [[1, 5], [1, 4], [0, 2], [1, 5], [0, 3]].forEach((n, i) => (K.c.n[ajouterJours(T, i - 8)] = n));
  })`);
  assert.match(await p.innerText('main'), /heure du bilan/);
  await p.click('[data-a=kaizen]');
  assert.match(await p.innerText('dialog'), /4,7[\s\S]*2,5[\s\S]*un indice, pas une preuve/);
  await p.click('[data-a=kzverdict][data-x=oui]');
  await attendre(() => lire()?.l?.[0]?.v === 'oui' && !lire().c, 'amélioration gardée');
  assert.match(await p.innerText('dialog'), /Ce qui marche sur toi/);
  // Trop peu de jours : aucune conclusion
  assert.match(await p.evaluate('phraseBilan({ a: 5, na: 1, s: 1, ns: 1 })'), /Pas assez/);
  assert.match(await p.evaluate('phraseBilan({ a: 5, na: 6, s: 0, ns: 0 })'), /manque des jours sans/);
  // Un soir se note le lendemain seulement
  assert.deepEqual(
    await p.evaluate("[0, -1].map((i) => notable({ q: 'soir' }, ajouterJours(jourRepas(), i)))"),
    [false, true],
  );
  // Une séance manquée ne compte ni pour ni contre
  assert.deepEqual(
    await p.evaluate(`(() => {
      const T = jourRepas(), hier = ajouterJours(T, -1), av = ajouterJours(T, -2);
      seances.kz1 = { d: hier, s: 'swim', t: 'Manquée', m: 30, e: [] };
      seances.kz2 = { d: av, s: 'swim', t: 'Faite', m: 30, e: [], fait: { m: 30, t: 20 } };
      recalculer();
      const r = joursTest({ q: 'swim', d: av, f: hier, n: {} });
      delete seances.kz1; delete seances.kz2; recalculer();
      return r.map((d) => ecartJours(d, T));
    })()`),
    [2],
  );
  await p.click('[data-a=kzchoix] >> nth=0');
  for (const width of [320, 390]) {
    await p.setViewportSize({ width, height: 844 });
    assert.deepEqual(
      await p.evaluate(() =>
        [...document.querySelectorAll('dialog *')]
          .filter((e) => !e.closest('.chips') && e.getBoundingClientRect().right > innerWidth + 1)
          .map((e) => e.outerHTML.slice(0, 80)),
      ),
      [],
      `kaizen en ${width}`,
    );
  }
  await p.click('[data-a=kzarret]');
  await p.click('#bul button');
  await attendre(() => !!lire()?.c, 'arrêt annulé');
  await p.evaluate('majConfig((c) => delete c.kz)');
});

// Boutons sans texte dont le dessin tombe à plus de 0,8 px du centre
const decentres = () =>
  p.evaluate(() =>
    [...document.querySelectorAll('button, label[role=button]')]
      .filter((b) => b.offsetWidth && !b.textContent.trim() && b.querySelectorAll('svg.i').length === 1)
      .flatMap((b) => {
        const s = b.querySelector('svg.i'),
          B = [...s.children].map((c) => c.getBBox()),
          r = b.getBoundingClientRect(),
          m = s.getScreenCTM(),
          milieu = (o, t) => (Math.min(...B.map((q) => q[o])) + Math.max(...B.map((q) => q[o] + q[t]))) / 2,
          dx = m.a * milieu('x', 'width') + m.e - r.left - r.width / 2,
          dy = m.d * milieu('y', 'height') + m.f - r.top - r.height / 2;
        return Math.max(Math.abs(dx), Math.abs(dy)) > 0.8
          ? [`${b.dataset.a || b.className} ${dx.toFixed(1)} ${dy.toFixed(1)}`]
          : [];
      }),
  );

test('icônes centrées dans leurs boutons, sur tous les écrans', async () => {
  for (const v of ['jour', 'calendrier', 'nutrition', 'prepa', 'forme', 'coach', 'reglages']) {
    await p.evaluate(`allerA('${v}')`);
    await p.waitForTimeout(450);
    assert.deepEqual(await decentres(), [], v);
  }
  await p.evaluate("majConfig((c) => (c.bo = { l: [{ id: 'z', t: 'Semi', d: aujourdhui() }], off: [] }))");
  for (const f of ['bocal', 'kaizen', 'kzperso', 'peser', 'ton']) {
    await p.evaluate(`ACTIONS.${f}()`);
    await p.waitForTimeout(450);
    assert.deepEqual(await decentres(), [], f);
  }
  await p.evaluate('dialogue.close(); kzPerso = null; majConfig((c) => delete c.bo)');
  // Aucun caractère de texte ne sert plus d'icône
  for (const f of readdirSync('js'))
    assert.doesNotMatch(readFileSync('js/' + f, 'utf8'), />[×‹›+−✓]<\/button>/, f);
});

test('aucune barre de défilement, mais tout défile', async () => {
  await p.setViewportSize({ width: 390, height: 560 });
  await p.evaluate("allerA('jour')");
  const r = await p.evaluate(() => {
    const barre = (e) => getComputedStyle(e, '::-webkit-scrollbar').display;
    ACTIONS.ton();
    dialogue.scrollTop = 20;
    const o = { page: barre(document.documentElement), fenetre: barre(dialogue), y: dialogue.scrollTop };
    dialogue.close();
    scrollTo(0, 50);
    return { ...o, haut: scrollY };
  });
  assert.deepEqual(r, { page: 'none', fenetre: 'none', y: 20, haut: 50 });
  await p.setViewportSize({ width: 390, height: 844 });
});

test('bocal : écrire une victoire, piocher, retirer, rappel avant une séance dure', async () => {
  const lire = () => a.base.get('cfg')?.bo;
  await p.evaluate("majConfig((c) => delete c.bo); allerA('forme')");
  await p.click('main [data-a=bocal]');
  await p.click('[data-a=vicplus]');
  await p.click('[data-a=vicok]');
  assert.equal(lire()?.l?.length || 0, 0, 'rien de vide dans le bocal');
  await p.fill('#vicx', 'Fini <b>sous la pluie</b>');
  await p.click('[data-a=vicok]');
  await attendre(() => lire()?.l?.[0]?.t === 'Fini <b>sous la pluie</b>', 'victoire gardée');
  await p.click('[data-a=piocher]');
  assert.equal(await p.locator('.vic').count(), 1);
  const auto = await p.evaluate(`(() => {
    const T = aujourdhui(), av = ajouterJours(T, -3);
    seances.bo1 = { d: av, s: 'run', t: 'Côtes', m: 50, e: [], rpe: 9, fait: { m: 50, t: 60 } };
    seances.bo2 = { d: av, s: 'run', t: 'Forcée', m: 50, e: [], rpe: 9, com: 'douleur au genou', fait: { m: 50, t: 60 } };
    recalculer();
    const t = victoires().map((v) => v.t).join('|'),
      dure = { d: T, s: 'run', t: 'VMA', e: [{ n: 'x', r: 6, m: 3, p: 108, rm: 2, rp: 60 }] },
      o = { t, r: rappelVictoire(dure), f: rappelVictoire({ ...dure, e: [{ n: 'x', r: 1, m: 40, p: 72, rm: 0, rp: 0 }] }) };
    delete seances.bo1; delete seances.bo2; recalculer();
    return o;
  })()`);
  assert.match(auto.t, /Côtes/);
  assert.doesNotMatch(auto.t, /Forcée/, 'une séance finie dans la douleur ne se célèbre pas');
  assert.match(auto.r, /Quand ça devient dur/);
  assert.doesNotMatch(auto.r, /<b>sous/, 'texte échappé');
  assert.equal(auto.f, '', 'rien avant un footing facile');
  for (const width of [320, 390]) {
    await p.setViewportSize({ width, height: 844 });
    for (const x of ['bocal', 'ton']) {
      await p.evaluate(`ACTIONS.${x}()`);
      assert.deepEqual(
        await p.evaluate(() =>
          [...document.querySelectorAll('dialog *')]
            .filter((e) => e.getBoundingClientRect().right > innerWidth + 1)
            .map((e) => e.outerHTML.slice(0, 80)),
        ),
        [],
        `${x} en ${width}`,
      );
    }
  }
  await p.evaluate('ACTIONS.bocal()');
  await p.click('[data-a=vicsup] >> nth=0');
  await attendre(() => lire()?.l?.length === 0, 'retirée');
  await p.click('#bul button');
  await attendre(() => lire()?.l?.length === 1, 'retrait annulé');
  await p.evaluate("majConfig((c) => { delete c.bo; c.gen.ton = 'equilibre'; }); dialogue.close()");
});

test('poids : se peser, tendance, poids visé, annuler', async () => {
  const garde = await p.evaluate('structuredClone(config.p)'),
    T = await p.evaluate('aujourdhui()'),
    an = 'k/' + T.slice(0, 4);
  await p.evaluate(
    "majConfig((c) => Object.assign(c.p, { poids: 80, taille: 178, vise: '' })); allerA('forme')",
  );
  assert.match(await p.innerText('main'), /Ton poids/);
  await p.click('[data-a=peser]');
  assert.equal(await p.inputValue('#pev'), '80,0');
  await p.click('[data-a=pepas][data-x="-0.1"]');
  assert.equal(await p.inputValue('#pev'), '79,9');
  await p.fill('#pev', '79,4');
  await p.click('.pes .ajou');
  assert.equal(await p.inputValue('#pev'), '79,4', 'la saisie en cours est gardée');
  await p.click('[data-a=pevise][data-x="-0.5"]');
  await p.click('[data-a=pegarder]');
  await attendre(() => a.base.get(an)?.r[T] === 79.4, 'pesée enregistrée');
  assert.deepEqual(await p.evaluate('[config.p.poids, config.p.vise]'), [79.4, 78.5]);
  await p.click('#bul button');
  await attendre(() => !a.base.has(an), 'pesée annulée');
  // Six semaines à −0,5 kg, avec du bruit : la tendance et le rythme ressortent
  const r = await p.evaluate(`(() => {
    pesees = {};
    for (let i = 0; i <= 42; i += 3) pesees[ajouterJours(aujourdhui(), i - 42)] = Math.round((82 - i / 14 + (i % 2 ? 0.4 : -0.4)) * 10) / 10;
    afficher();
    return [rythmePoids(), tendancePoids().at(-1).t, $('vue').innerText];
  })()`);
  assert.ok(Math.abs(r[0] + 0.5) < 0.12, 'rythme ' + r[0]);
  assert.ok(Math.abs(r[1] - 79.2) < 0.6, 'tendance ' + r[1]);
  assert.match(r[2], /Tu perds environ 0,[45] kg par semaine/);
  // Perte trop rapide : l'appli le dit. Dernière pesée trop vieille aussi. Poids visé trop bas : refusé
  const phrases = await p.evaluate(`(() => {
    const suite = (pas, fin) => [...Array(15)].map((_, i) => ({ d: ajouterJours(aujourdhui(), fin - 42 + i * 3), v: 90 - i * pas, t: 90 - i * pas }));
    return [phrasePoids(suite(0.6, 0)), phrasePoids(suite(0.1, -20))];
  })()`);
  assert.match(phrases[0], /C'est rapide/);
  assert.match(phrases[1], /Dernière pesée le/);
  assert.equal(
    await p.evaluate('((config.p.vise = 64), ACTIONS.peser(), ACTIONS.pevise(-0.5), config.p.vise)'),
    64,
  );
  for (const width of [320, 390]) {
    await p.setViewportSize({ width, height: 844 });
    assert.deepEqual(
      await p.evaluate(() =>
        [...document.querySelectorAll('dialog *, main .sec *')]
          .filter((e) => e.getBoundingClientRect().right > innerWidth + 1)
          .map((e) => e.outerHTML.slice(0, 80)),
      ),
      [],
      `poids en ${width}`,
    );
  }
  await p.evaluate(
    (g) => (dialogue.close(), (pesees = {}), majConfig((c) => (c.p = g)), allerA('jour')),
    garde,
  );
});
