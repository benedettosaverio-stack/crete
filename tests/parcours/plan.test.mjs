// Prépa, réglages, accueil et trajectoire.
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

test('trajectoire : un temps estimé, un chrono ajouté au doigt, annulé, et rien sans objectif', async () => {
  const garde = await p.evaluate('[Object.entries(seances), structuredClone(config)]');
  await p.evaluate(`(() => {
    const T = aujourdhui();
    majConfig((c) => { c.goals = [{ id: 'gt', n: 'Semi', d: ajouterJours(T, 70), k: 'semi', pr: 'A', o: '1:59:00', max: '' }]; delete c.p.refs; });
    appliquerSeances([...Object.keys(seances).map((id) => [id, null]),
      ['t0', { d: ajouterJours(T, -3), s: 'run', t: 'Footing', m: 45, e: [], o: '', fait: { m: 45, t: 40, km: 7, hr: Math.round(config.p.ltR * 0.87) } }]]);
    allerA('prepa');
  })()`);
  const carte = () => p.innerText('.ctj');
  assert.match(
    await carte(),
    /Semi, si tu courais[\s\S]*\d\sh\s\d\d\sà\s\d\sh\s\d\d[\s\S]*À confirmer[\s\S]*Ajouter un chrono/,
  );
  await p.click('[data-a=chronos]');
  await p.click('[data-a=chkm][data-x="10"]');
  await p.fill('[data-ch=h]', '0');
  await p.fill('[data-ch=m]', '10');
  await p.fill('[data-ch=s]', '00');
  await p.click('[data-a=chgarder]');
  assert.match(await p.innerText('#chal'), /impossible/);
  await p.fill('[data-ch=m]', '54');
  assert.match(await p.innerText('#chal'), /5:24/);
  await p.click('[data-a=chgarder]');
  await attendre(() => a.base.get('cfg')?.p?.refs?.[0]?.t === 3240, 'chrono enregistré');
  assert.match(await carte(), /Tes chronos/);
  assert.ok(await p.evaluate('trajectoire().precision > 1'));
  assert.match(await p.evaluate('resumeProfil()'), /TRAJECTOIRE CALCULÉE/);
  for (const width of [320, 390]) {
    await p.setViewportSize({ width, height: 844 });
    assert.ok(await p.evaluate('document.documentElement.scrollWidth <= innerWidth'), `tient en ${width}`);
  }
  await p.click('[data-a=chronos]');
  await p.click('[data-a=chsup]');
  await attendre(() => a.base.get('cfg')?.p?.refs?.length === 0, 'chrono supprimé');
  await p.click('#bul button');
  await attendre(() => a.base.get('cfg')?.p?.refs?.length === 1, 'suppression annulée');
  await p.click('dialog [data-a=fermer]');
  await p.evaluate('majConfig((c) => { c.goals = []; })');
  assert.equal(await p.locator('.ctj').count(), 0);
  await p.evaluate(([L, c]) => {
    appliquerSeances(Object.keys(seances).map((id) => [id, null]));
    appliquerSeances(L);
    majConfig((x) => {
      delete x.p.refs;
      Object.assign(x, c);
    });
    allerA('jour');
  }, garde);
});

test('changer de prépa : l’ancienne part avec ses séances, la nouvelle repart de zéro', async () => {
  const garde = await p.evaluate('[Object.entries(seances), structuredClone(config)]');
  await p.evaluate(`(() => {
    const T = aujourdhui(), S = (d, x) => ({ d: ajouterJours(T, d), s: 'run', t: 'Footing', m: 40, e: [], o: '', ...x });
    majConfig((c) => { c.goals = [{ id: 'vieux', n: 'Vieux semi', d: ajouterJours(T, 60), k: 'semi', pr: 'A', o: '', max: '' }]; });
    appliquerSeances([...Object.keys(seances).map((id) => [id, null]),
      ['f1', S(-3, { fait: { m: 40, t: 30 } })], ['v1', S(2)], ['v2', S(30)], ['v3', S(80)]]);
    ouvrirObjectif('vieux');
  })()`);
  assert.equal(await p.evaluate('etatPrepa().faites'), 1);
  await p.click('[data-a=butsup]');
  assert.match(await p.innerText('dialog[open]'), /2 séances/);
  await p.click('[data-a=butsup2][data-x="1"]');
  assert.deepEqual(await p.evaluate('Object.keys(seances).sort()'), ['f1', 'v3']);
  await p.click('#bul button');
  assert.equal(await p.evaluate('Object.keys(seances).length + config.goals.length'), 5);
  await p.evaluate("ouvrirObjectif('vieux')");
  await p.click('[data-a=butsup]');
  await p.click('[data-a=butsup2][data-x="1"]');
  // Toutes les sortes d'objectif donnent une prépa, avec ou sans course
  for (const k of ['marathon', '70.3', 'hyrox', 'velo', 'force', 'forme', 'autre']) {
    await p.evaluate((k) => {
      ouvrirObjectif();
      objectif.g.k = k;
      objectif.g.n = 'Cap ' + k;
      ACTIONS.obgarder();
      allerA('prepa');
    }, k);
    const M = await p.evaluate(
      '(({ faites, total, but, phase }) => ({ faites, total, n: but.n, e: !!phase, c: semainesPrepa(etatPrepa()).S.some((x) => x.reste) }))(etatPrepa())',
    );
    assert.equal(M.faites, 0, k);
    assert.ok(M.total > 5 && M.e && M.c, k);
    assert.equal(M.n, 'Cap ' + k);
    assert.match(
      await p.innerText('main'),
      new RegExp('Cap ' + k + '[\\s\\S]*(Ta prépa reste|Encore .+) à écrire'),
    );
    await p.evaluate('ouvrirObjectif(config.goals[0].id)');
    await p.click('[data-a=butsup]');
    if (await p.locator('[data-a=butsup2]').count()) await p.click('[data-a=butsup2][data-x=""]');
  }
  await p.evaluate(([L, c]) => {
    appliquerSeances(Object.keys(seances).map((id) => [id, null]));
    appliquerSeances(L);
    majConfig((x) => Object.assign(x, c));
    allerA('jour');
  }, garde);
});

test('progrès : aucun verdict de forme sur un compte tout neuf', async () => {
  await p.click('nav [data-x=forme]');
  assert.match(await p.innerText('#vue'), /Cette semaine/);
  assert.doesNotMatch(await p.innerText('#vue'), /s'ajouteront ici|Bientôt/);
  assert.equal(await p.locator('#pmc, .eff').count(), 0);
});

test('avec « Réduire les animations », rien ne bouge', async () => {
  // L'anneau de l'assistant bat en continu : lui aussi doit s'arrêter
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await attendre(() => p.evaluate('!document.getAnimations().length'), 'fin des animations déjà lancées');
  await p.click('nav [data-x=jour]');
  assert.equal(
    await p.evaluate(
      'feter(10), document.querySelectorAll(".fete").length + document.getAnimations().length',
    ),
    0,
  );
  await p.emulateMedia({ reducedMotion: 'no-preference' });
});

test('prépa course et muscu : muscu entière, courses personnalisées, puis sans IA', async () => {
  await p.evaluate(`majConfig((c) => {
    c.goals = [{ id: 'g', n: 'Semi', d: ajouterJours(aujourdhui(), 60), k: 'semi', pr: 'A' }];
    c.dispo = [0, 60, 60, 60, 0, 120, 120].map((m) => ({ m, s: m ? ['run', 'force'] : [] }));
    Object.assign(c.gen, { force: 2, courses: 3, long: 6 });
    c.mu = { ...MUSCU_DEFAUT, duree: 60 };
    c.rout = [];
  }), allerA('prepa'), ACTIONS.plan('prepa')`);
  if (!(await p.$('.reste [data-a=generer]'))) {
    await p.evaluate('semTouche || ACTIONS.cadsem(saison()[0].d)');
    await p.click('[data-a=reecrire]');
  }
  await p.click('[data-a=generer] >> nth=-1');
  await p.waitForSelector('[data-a=accepter]');
  const l = await p.evaluate(
    'prepa.l.map((w) => ({ s: w.s, t: w.t, o: w.o, m: minutesSeance(w), x: (w.x || []).length }))',
  );
  assert.ok(
    l.filter((w) => w.s === 'force').every((w) => w.m >= 40 && w.x >= 3),
    'muscu trop courte',
  );
  assert.ok(l.filter((w) => w.s === 'force').some((w) => w.m >= 55));
  assert.ok(l.filter((w) => w.s === 'run').every((w) => /perso/.test(w.t) && /propres/.test(w.o)));
  await p.click('[data-a=jeter]');
  // IA en panne : la prépa calculée reste utilisable
  await p.route('**/api/coach', (r) => r.fulfill({ status: 402, body: '{"code":"credit"}' }));
  if (!(await p.$('.reste [data-a=generer]'))) {
    await p.evaluate('semTouche || ACTIONS.cadsem(saison()[0].d)');
    await p.click('[data-a=reecrire]');
  }
  await p.click('[data-a=generer] >> nth=-1');
  await p.waitForSelector('[data-a=accepter]');
  assert.match(await p.innerText('#vue'), /construit cette prépa seule/);
  assert.ok((await p.evaluate('prepa.l.length')) >= l.length - 1);
  await p.click('[data-a=jeter]');
  await p.unroute('**/api/coach');
});

test("Plan : créer n'est proposé que s'il manque des séances", async () => {
  const garde = await p.evaluate('structuredClone(seances)');
  const bloc = () => p.evaluate("document.querySelector('.reste')?.innerText || ''");
  await p.evaluate("seances = {}; recalculer(); allerA('prepa')");
  assert.match(await bloc(), /Créer ma prépa/);
  await p.evaluate(`saison().forEach((x, i) => {
    const d = ajouterJours(x.d, 6);
    seances['t' + i] = { id: 't' + i, d, s: 'run', t: 'Footing', m: 40 };
  }); recalculer(); allerA('prepa')`);
  assert.equal(await bloc(), '');
  await p.evaluate('ACTIONS.cadsem(saison()[2].d)');
  await p.click('[data-a=reecrire]');
  assert.match(await p.innerText('.choix'), /Cette semaine seulement\s+1 séance à remplacer/);
  await p.click('.choix [data-a=generer] >> nth=0');
  await p.waitForSelector('[data-a=accepter]');
  assert.deepEqual(
    await p.evaluate('[prepa.sem.length, prepa.sem[0].d === saison()[2].d, seancesRemplacees().join()]'),
    [1, true, 't2'],
  );
  await p.click('[data-a=jeter]');
  await p.evaluate("delete seances.t3; delete seances.t4; recalculer(); allerA('prepa')");
  assert.match(await bloc(), /Encore 2 semaines à écrire/);
  await p.evaluate((g) => ((seances = g), recalculer(), afficher()), garde);
});

test('réglages au doigt : disponibilités, muscu, matériel', async () => {
  const cfg = () => a.base.get('cfg');
  await p.evaluate("ACTIONS.pg('dispo')");
  await p.click('[data-a=djour][data-x="0"]');
  const m = await p.evaluate('config.dispo[0].m');
  await p.click('[data-a=dmin][data-x="15"]');
  await attendre(() => cfg().dispo[0].m === m + 15, 'minutes du lundi');
  await p.evaluate("ACTIONS.pg('muscu')");
  await p.click('[data-a=mupuce][data-x="ef|10"]');
  await p.selectOption('#mu-split', 'ppl');
  await p.fill('#mx-bench', '92,5');
  await p.press('#mx-bench', 'Tab');
  await attendre(() => cfg().mu?.mx?.bench === 92.5 && cfg().mu.ef === 10, 'réglages de muscu');
  assert.equal(cfg().mu.split, 'ppl');
  await p.evaluate("ACTIONS.pg('sante')");
  await p.click('[data-a=mateq][data-x="Piscine"]');
  await p.fill('#gmat', 'Rameur');
  await p.press('#gmat', 'Tab');
  await attendre(() => /Piscine.*Rameur/.test(cfg().gen.mat), 'matériel');
  for (const l of [320, 375]) {
    await p.setViewportSize({ width: l, height: 720 });
    for (const x of ['moi', 'seuils', 'dispo', 'muscu', 'sante']) {
      await p.evaluate(`ACTIONS.pg('${x}')`);
      const trop = await p.evaluate(() =>
        [...document.querySelectorAll('main *')]
          .filter((e) => !e.closest('.chips'))
          .filter((e) => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
          .map((e) => e.outerHTML.slice(0, 80)),
      );
      assert.deepEqual(trop, [], `${x} en ${l} px`);
      // Rien ne sort non plus de sa carte
      assert.equal(
        await p.evaluate(() =>
          [...document.querySelectorAll('.grp > *')].some((e) => e.scrollWidth > e.clientWidth + 1),
        ),
        false,
        `${x} en ${l} px, carte`,
      );
    }
  }
  await p.setViewportSize({ width: 390, height: 844 });
});

test('le coach : gras affiché, balises neutralisées', async () => {
  assert.equal(await p.evaluate("texteCoach('**Pull** <img src=x>')"), '<b>Pull</b> &lt;img src=x&gt;');
});

test("accueil : la semaine et le chemin jusqu'à l'objectif", async () => {
  await p.evaluate(`(() => {
    const T = aujourdhui(), l = lundi(T);
    config.goals = [{ id: 'g', n: 'Semi', d: ajouterJours(l, 27), k: 'semi', pr: 'A', o: '', max: '' }];
    seances = { x: { d: ajouterJours(l, 7), s: 'run', t: 'Footing', m: 40, e: [], o: '' },
      y: { d: T, s: 'force', t: 'Pull', m: 45, e: [], o: '', ef: 10 } };
    recalculer(); allerA('jour');
  })()`);
  assert.equal(await p.textContent('#titre'), 'Pull');
  assert.match(await p.textContent('#heros'), /1\sh\s05/);
  assert.equal(await p.locator('#heros .ann rect').count(), 60);
  assert.equal(await p.locator('.sj button').count(), 7);
  assert.equal(await p.locator('.sm_').count(), 4);
  await p.locator('.sm_').nth(1).click();
  assert.match(await p.textContent('.rt_'), /1 séance, 40 min/);
  // Le bandeau reste en haut, opaque, quand on descend
  await p.evaluate('scrollTo(0, 400)');
  await p.waitForFunction(() => document.getElementById('haut').classList.contains('pose'));
  const haut = await p.evaluate(() => {
    const e = document.getElementById('haut');
    return { y: e.getBoundingClientRect().top, d: scrollY, c: getComputedStyle(e).backgroundColor };
  });
  assert.ok(haut.d > 100 && haut.y === 0, JSON.stringify(haut));
  assert.doesNotMatch(haut.c, /rgba|\/|transparent/);
  // Plan : toucher une semaine du cadran montre ses séances et ses boutons
  await p.evaluate("allerA('prepa')");
  assert.equal(await p.locator('.cads').count(), 4);
  await p.evaluate('ACTIONS.cadsem(saison()[1].d)');
  assert.match(await p.textContent('#cad .cadc'), /^30\s*de charge/);
  assert.match(await p.innerText('#relf'), /Voir au calendrier\s+Réécrire[\s\S]*40 min/);
  await p.click('.osem [data-a=aller]');
  assert.equal(await p.evaluate('vue'), 'calendrier');
  await p.evaluate("allerA('jour')");
  // Rien n'a été enregistré : recharger remet le carnet d'origine
  await p.reload();
  await p.waitForSelector('#titre');
});
