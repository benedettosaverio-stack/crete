import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { MOTEUR, creerCompte, ouvrirAppli } from './outils.mjs';

let a, p;
const choisir = (x) => () => p.click(`[data-x^="${x}|"]`);
const dansUnAn = () => new Date(Date.now() + 100 * 864e5).toISOString().slice(0, 10);
const attendre = async (f, quoi) => {
  for (let i = 0; i < 60; i++) {
    if (await f()) return;
    await new Promise((ok) => setTimeout(ok, 100));
  }
  assert.fail('attendu : ' + quoi);
};
before(async () => {
  a = await ouvrirAppli();
  p = a.page;
});
after(async () => a.fermer());

test("l'animation de lancement s'efface seule et ne revient pas au rechargement", async () => {
  await p.waitForSelector('#lancement', { state: 'hidden', timeout: 5000 });
  await p.reload();
  assert.equal(await p.locator('#lancement').isVisible(), false);
});

test('créer un compte et obtenir un plan pour un sport libre', async () => {
  await creerCompte(p, {
    nom: async () => (await p.fill('#o-nom', 'Léa'), p.fill('#o-an', '1995')),
    k: async () => (await p.click('[data-x^="k|autre|"]'), p.fill('#o-sn', 'Football')),
    date: async () => (await p.fill('#o-d', dansUnAn()), p.press('#o-d', 'Tab')),
    sp: choisir('sp|run'),
    niv: choisir('niv|intermédiaire'),
    now: () => p.fill('#o-now', '3'),
    cour: choisir('cour|3'),
    chr: choisir('src|non'),
    jr: async () => {
      for (const j of [1, 3, 6]) await p.selectOption('#o-j' + j, '90');
    },
  });
  await attendre(
    () => a.base.has('cfg') && [...a.base.keys()].some((k) => k.startsWith('w/')),
    'profil et séances enregistrés',
  );
  assert.match(a.demandesIA[0].messages[0].content, /Football/);
  // La prépa va jusqu'à l'objectif, sans dépasser 3 courses par semaine
  const w = [...a.base].filter(([k]) => k.startsWith('w/')).map(([, x]) => x);
  const fin = Math.max(...w.map((x) => Date.parse(x.d)));
  assert.ok(Date.parse(dansUnAn()) - fin <= 7 * 864e5, "dernière séance dans la semaine de l'objectif");
  const parSemaine = {};
  for (const x of w.filter((x) => x.s === 'run')) {
    const l = new Date(Date.parse(x.d) - ((new Date(x.d).getUTCDay() + 6) % 7) * 864e5)
      .toISOString()
      .slice(0, 10);
    parSemaine[l] = (parSemaine[l] || 0) + 1;
  }
  assert.ok(Math.max(...Object.values(parSemaine)) <= 3);
});

test('une routine apparaît dans le calendrier et survit au rechargement', async () => {
  await p.click('nav [data-x=prepa]');
  await p.click('[data-a=plan][data-x=routines]');
  await p.click('[data-a=rneuve]');
  await p.selectOption('#es', 'autre:Yoga');
  await p.fill('#em', '30');
  for (const j of [0, 2]) await p.click(`[data-a=rj][data-x="${j}"]`);
  await p.click('[data-a=garder]');
  await attendre(() => a.base.get('cfg').rout?.length === 1, 'routine enregistrée');
  await p.reload();
  await p.click('nav [data-x=calendrier]');
  await p.click('.bt [data-a=cmois]');
  await p.click('[data-a=cdec][data-x="1"]');
  assert.ok((await p.locator('.bj i').count()) >= 8, 'routine visible sur le mois');
  await p.click('.bt [data-a=cmois]');
});

test('séance de muscu guidée : une série validée survit à une fermeture brutale', async () => {
  await p.evaluate(
    `(() => { const d = aujourdhui(), id = nouvelId(); return appliquerSeances([[id, { ...construireMuscu('push', d, 50), d, id }]]), ouvrirFiche(id); })()`,
  );
  await p.click('[data-a=lgo]');
  await p.click('[data-a=ckliste]');
  await p.fill('#l0-0k', '60');
  await p.press('#l0-0k', 'Tab');
  await p.click('[data-a=lok] >> nth=0');
  await attendre(() => [...a.base.values()].some((w) => w.x?.[0]?.f?.[0]?.k === 60), 'série enregistrée');
  await p.reload();
  await p.click('nav [data-x=jour]');
  await p.click('[data-a=lgo]');
  await p.click('[data-a=ckliste]');
  assert.equal(await p.locator('.ls.ok').count(), 1);
  await p.click('[data-a=lfin]');
  await p.click('#rap .rph [data-a=rpferme]');
});

test('créer une séance au doigt : sport, jour, durée, modèle, étape', async () => {
  const demain = await p.evaluate('ajouterJours(aujourdhui(), 1)'),
    apres = await p.evaluate('ajouterJours(aujourdhui(), 20)');
  await p.evaluate(`ACTIONS.neuve('${demain}')`);
  await p.click('[data-a=edsport][data-x=bike]');
  await p.click('[data-a=edpas][data-x="5"]');
  assert.equal(await p.inputValue('#em'), '50');
  await p.click('[data-a=edduree][data-x="90"]');
  assert.equal(await p.evaluate('minutesSeance(edition.w)'), 90);
  // Un modèle, puis une étape réglée sans clavier
  await p.click('[data-a=edsport][data-x=run]');
  await p.click('[data-a=edmod] >> text=Seuil');
  await p.click('[data-a=edex][data-x="1"]');
  await p.click('.xd [data-a=epv][data-x="1|r|1"]');
  await p.click('.xd [data-a=epz][data-x="1|4"]');
  assert.deepEqual(await p.evaluate('[edition.w.e[1].r, zoneDe("run", edition.w.e[1].p)]'), [4, 5]);
  // Date hors des deux semaines, heure ajoutée puis retirée
  await p.fill('#ed', apres);
  assert.equal(await p.locator('.jours .on').getAttribute('data-x'), apres);
  await p.fill('#eh', '18:30');
  assert.equal(await p.locator('.rg:has(#eh) b').textContent(), '18:30');
  await p.click('[data-a=edh0]');
  assert.equal(await p.evaluate('edition.w.h'), '');
  await p.fill('#eh', '07:15');
  await p.click('[data-a=garder]');
  await attendre(
    () => [...a.base.values()].some((w) => w.d === apres && w.h === '07:15' && w.e?.[1]?.r === 4),
    'séance enregistrée',
  );
});

test('la muscu se remplit pour la durée choisie', async () => {
  await p.evaluate(`ACTIONS.neuve(aujourdhui())`);
  await p.click('[data-a=edsport][data-x=force]');
  await p.click('[data-a=edtype][data-x=push]');
  for (const m of [45, 60, 90]) {
    await p.click(`[data-a=edduree][data-x="${m}"]`);
    const v = await p.evaluate('edition.w.m');
    assert.ok(Math.abs(v - m) <= 10, `${m} min demandées, ${v} obtenues`);
  }
  // Le footing s'ajoute, et reste quand on change de type ou de durée
  await p.click('[data-a=edef][data-x="10"]');
  await p.click('[data-a=edduree][data-x="45"]');
  await p.click('[data-a=edtype][data-x=pull]');
  assert.equal(await p.evaluate('minutesSeance(edition.w) - edition.w.m'), 20);
  await p.click('[data-a=garder]');
  await attendre(
    () => [...a.base.values()].some((w) => w.mt === 'pull' && w.ef === 10),
    'footing enregistré',
  );
  const id = [...a.base.values()].find((w) => w.mt === 'pull' && w.ef === 10).id;
  await p.evaluate(`ouvrirFiche('${id}')`);
  assert.equal(await p.locator('dialog .ep', { hasText: 'Footing facile' }).count(), 2);
  await p.click('[data-a=lgo]');
  await p.click('[data-a=ckliste]');
  await p.click('[data-a=lef][data-x="0"]');
  assert.equal(await p.locator('.lef.f').count(), 1);
  await attendre(() => a.base.get('w/' + id).efv?.[0] === 1, 'footing coché');
  if (process.env.VUES) await p.screenshot({ path: '/tmp/ef1.png' });
  await p.evaluate(`fermerSeance(); appliquerSeances([['${id}', null]])`);
});

test("rien ne dépasse de l'écran, du petit iPhone au grand", async () => {
  const deborde = () =>
    p.evaluate(() => {
      const L = document.documentElement.clientWidth;
      return [...document.querySelectorAll('dialog *')]
        .filter((e) => !e.closest('.jours, .chips') || e.matches('.jours, .chips'))
        .filter((e) => {
          const r = e.getBoundingClientRect();
          return r.width && (r.right > L + 1 || r.left < -1);
        })
        .map((e) => e.outerHTML.slice(0, 80));
    });
  for (const l of [320, 375, 430]) {
    await p.setViewportSize({ width: l, height: 720 });
    for (const s of ['run', 'bike', 'swim', 'force']) {
      await p.evaluate(`ACTIONS.neuve(aujourdhui()); ACTIONS.edsport('${s}'); ACTIONS.edtxt();`);
      if (s !== 'force') await p.evaluate('ACTIONS.eplus()');
      else await p.click('[data-a=edex][data-x="0"]');
      assert.deepEqual(await deborde(), [], `${s} en ${l} px`);
      // Les champs date et heure tiennent dans leur ligne, sans se chevaucher
      // (une seule mesure : la fenêtre peut encore être en train de glisser)
      const [d, h] = await p.evaluate(() =>
        ['ed', 'eh'].map((c) => document.getElementById(c).getBoundingClientRect().toJSON()),
      );
      assert.ok(d.bottom <= h.top + 1 && d.height >= 44 && h.height >= 44, JSON.stringify([d, h]));
    }
    await p.evaluate("ouvrirRoutine({ s: 'autre', sn: 'Yoga' }, {})");
    assert.deepEqual(await deborde(), [], `routine en ${l} px`);
    await p.evaluate('ouvrirObjectif()');
    assert.deepEqual(await deborde(), [], `objectif en ${l} px`);
    await p.evaluate('dialogue.close()');
  }
  await p.setViewportSize({ width: 390, height: 844 });
});

test(
  'réordonner les exercices : appui long au doigt, puis glisser',
  { skip: MOTEUR !== 'chromium' },
  async () => {
    const cdp = await p.context().newCDPSession(p);
    const doigt = (type, x, y) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
    const ordre = () => p.evaluate('edition.w.x.map((x) => x.e).join()');
    const centre = async (i) => {
      const b = await p.locator('[data-tri=exercices] .xt b').nth(i).boundingBox();
      return [b.x + b.width / 2, b.y + b.height / 2];
    };
    await p.evaluate(
      `(() => { const d = aujourdhui(); ouvrirEditeur({ ...construireMuscu('push', d, 50), d }, null); })()`,
    );
    await p.locator('[data-tri=exercices]').scrollIntoViewIfNeeded();
    await pause(400);
    const avant = (await ordre()).split(',');
    // Un glissement immédiat fait défiler, sans rien déplacer
    let [x, y] = await centre(0);
    await doigt('touchStart', x, y);
    for (let k = 1; k < 6; k++) await doigt('touchMove', x, y - 12 * k);
    await doigt('touchEnd');
    assert.equal(await ordre(), avant.join());
    await pause(500);
    // Appui long : la liste se replie, le premier descend de deux places
    await p.locator('[data-tri=exercices] .xt').first().scrollIntoViewIfNeeded();
    [x, y] = await centre(0);
    await doigt('touchStart', x, y);
    await pause(420);
    assert.equal(await p.locator('.tri-actif .prise').count(), 1);
    const pas = await p.evaluate('prise.pas');
    for (let k = 1; k <= 8; k++) await doigt('touchMove', x, y + (pas * 2.1 * k) / 8);

    await doigt('touchEnd');
    assert.equal(await ordre(), [avant[1], avant[2], avant[0], ...avant.slice(3)].join());
    // Souris, par la poignée : on le remonte tout en haut
    const b = await p.locator('.poig').nth(2).boundingBox();
    await p.mouse.move(b.x + 10, b.y + 10);
    await p.mouse.down();
    await p.mouse.move(b.x + 10, b.y - 400, { steps: 8 });
    await p.mouse.up();
    assert.equal(await ordre(), avant.join());
    // Clavier
    await p.locator('.poig').nth(0).focus();
    await p.keyboard.press('ArrowDown');
    assert.equal((await ordre()).split(',')[1], avant[0]);
    const garde = await ordre();
    await pause(80); // le clic qui suit un glissement est ignoré pendant 60 ms
    await p.click('[data-a=garder]');
    await attendre(
      () => [...a.base.values()].some((w) => w.x?.map?.((x) => x.e).join() === garde),
      'ordre enregistré',
    );
  },
);

test('réordonner pendant la séance : les séries validées suivent leur exercice', async () => {
  await p.evaluate(
    `(() => { const d = aujourdhui(), id = 'tri1'; appliquerSeances([[id, { ...construireMuscu('pull', d, 50), d }]]); demarrerSeance(id); })()`,
  );
  await p.click('[data-a=ckliste]');
  await p.fill('#l0-0k', '50');
  await p.press('#l0-0k', 'Tab');
  await p.click('[data-a=lok] >> nth=0');
  const nom = await p.evaluate('live.x[0].e');
  const b = await p.locator('#live .lt').nth(0).boundingBox();
  await p.mouse.move(b.x + 120, b.y + 30);
  await p.mouse.down();
  await p.waitForSelector('#live .prise');
  await p.mouse.move(b.x + 120, b.y + 30 + (await p.evaluate('prise.pas')) * 1.1, { steps: 6 });
  await p.mouse.up();
  assert.deepEqual(await p.evaluate('[live.x[1].e, live.x[1].v[0].ok, live.x[live.ouv].e]'), [nom, 1, nom]);
  await attendre(
    () => a.base.get('w/tri1')?.x[1].e === nom && a.base.get('w/tri1').x[1].f?.[0]?.k === 50,
    'ordre et série enregistrés',
  );
  await p.click('[data-a=lquit]');
});

test('le coach propose, rien ne change sans validation', async () => {
  await p.click('nav [data-x=coach]');
  await p.click('[data-a=disc][data-x=entrainement]');
  await p.fill('#msg', 'Ajoute la boxe le mardi');
  await p.click('#saisie .env');
  await p.waitForSelector('[data-a=oui]');
  assert.equal(a.base.get('cfg').rout.length, 1);
  await p.click('[data-a=oui]');
  await attendre(() => a.base.get('cfg').rout.length === 2, 'routine acceptée');
});

test('photo de profil recadrée puis relue', async () => {
  await p.click('#breg');
  await p.click('[data-a=pg][data-x=moi]');
  await p.setInputFiles('#fph', 'icone-512.png');
  await p.click('[data-a=phok]');
  await attendre(() => a.base.get('x/photo')?.i.startsWith('data:image/jpeg'), 'photo enregistrée');
  await p.reload();
  await p.waitForSelector('#breg img');
});

test('aucune page ne déborde, même sur un petit téléphone', async () => {
  await p.setViewportSize({ width: 320, height: 640 });
  for (const v of ['jour', 'calendrier', 'prepa', 'forme', 'coach']) {
    await p.click(`nav [data-x=${v}]`);
    assert.equal(await p.evaluate('document.documentElement.scrollWidth - innerWidth'), 0, v);
  }
  await p.setViewportSize({ width: 390, height: 844 });
});

test('rapport de séance : relevé, mesures corrigées, records, cadran, puis tout se referme', async () => {
  const garde = await p.evaluate('[Object.entries(seances), structuredClone(config)]');
  await p.evaluate(`(() => {
    const T = aujourdhui();
    majConfig((c) => { c.goals = [{ id: 'gg', n: 'Trail des crêtes', d: ajouterJours(T, 40), k: 'trail', pr: 'A', o: '', max: '', cr: ajouterJours(T, -20) }]; });
    appliquerSeances([...Object.keys(seances).map((id) => [id, null]),
      ['r0', { d: ajouterJours(T, -7), s: 'run', t: 'Footing', m: 30, e: [], o: '', fait: { m: 30, t: 25, km: 5 } }],
      ['r1', { d: T, s: 'run', t: 'Footing', m: 30, o: '', e: [{ n: 'Facile', m: 30, r: 1, p: 72, rm: 0, rp: 0 }] }]]);
    ouvrirFiche('r1');
  })()`);
  await p.click('[data-a=fait]');
  const ecran = () => p.innerText('#rap');
  assert.match(await ecran(), /30 min[\s\S]*Prévu 30 min\s+Tenu/);
  assert.equal(await p.locator('#rap .ann rect').count(), 60);
  // Vraie distance : l'allure apparaît, et c'est un record
  await p.fill('#rp-km', '6,2');
  await p.press('#rp-km', 'Tab');
  await attendre(() => a.base.get('w/r1')?.fait?.km === 6.2, 'distance enregistrée');
  assert.match(await ecran(), /Record battu[\s\S]*4:50\/km[\s\S]*Ta plus longue course\s+6,2 km/);
  await p.fill('#rp-hr', '999');
  await p.press('#rp-hr', 'Tab');
  assert.equal(await p.inputValue('#rp-hr'), '');
  await p.click('[data-a=rpnote][data-x="7"]');
  await attendre(() => a.base.get('w/r1')?.rpe === 7, 'effort enregistré');
  for (const [width, height] of [
    [320, 568],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    assert.ok(await p.evaluate("$('rap').scrollWidth <= innerWidth"), `tient en ${width}`);
    assert.ok(await p.locator('.rpp .go').isVisible());
  }
  await p.click('[data-a=rpsuite]');
  assert.match(await ecran(), /J-40[\s\S]*2 séances faites[\s\S]*avant Trail des crêtes/);
  await p.click('.rpp [data-a=rpferme]');
  assert.equal(await p.evaluate("$('rap').open || !!rapport"), false);
  // On le revoit depuis la fiche ; sans objectif, il reste entier et sans cadran
  await p.evaluate("majConfig((c) => { c.goals = []; }); ouvrirFiche('r1')");
  await p.click('[data-a=rapport]');
  assert.match(await ecran(), /cette semaine|Semaine complète/);
  assert.equal(await p.locator('[data-a=rpsuite]').count(), 0);
  await p.click('.rpp [data-a=rpferme]');
  await p.evaluate(([L, c]) => {
    appliquerSeances(Object.keys(seances).map((id) => [id, null]));
    appliquerSeances(L);
    majConfig((x) => Object.assign(x, c));
  }, garde);
});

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
  await p.click('.rep_ [data-a=nplus][data-x=midi]');
  await p.fill('#nq', 'banane');
  await p.click('#nl [data-a=nchoix] >> nth=0');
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
    await p.waitForSelector('.dbl.pret');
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

test("l'appli restée ouverte charge seule la nouvelle version, sans rien couper", async () => {
  let v = 'aaaaaaa';
  await p.route('**/js/version.js', (r) =>
    r.fulfill({ contentType: 'application/javascript', body: `const VERSION = '${v}';\n` }),
  );
  await p.reload();
  await p.waitForSelector('nav button');
  await p.waitForTimeout(1200);
  await p.evaluate("allerA('prepa')");
  const revenir = () => p.evaluate("document.dispatchEvent(new Event('visibilitychange'))");
  // Même version : rien ne bouge
  await p.evaluate('window.temoin = 1');
  await revenir();
  await p.waitForTimeout(400);
  assert.equal(await p.evaluate('window.temoin'), 1);
  // Nouvelle version pendant qu'une feuille est ouverte : on attend sa fermeture
  v = 'bbbbbbb';
  await p.evaluate('((dernierControle = 0), ouvrirObjectif())');
  await revenir();
  await p.waitForTimeout(600);
  assert.equal(await p.evaluate('window.temoin'), 1, 'feuille ouverte, pas de rechargement');
  await p.click('dialog [data-a=fermer]');
  await attendre(() => p.evaluate("VERSION === 'bbbbbbb'").catch(() => false), 'nouvelle version chargée');
  await p.waitForSelector('nav .on');
  assert.equal(await p.evaluate('vue'), 'prepa', 'même onglet après la mise à jour');
  await p.unroute('**/js/version.js');
  await p.reload();
  await p.waitForSelector('nav button');
  await p.waitForTimeout(1200);
});

test('un plantage est signalé, sans donnée personnelle', async () => {
  assert.deepEqual(a.erreurs, []);
  assert.deepEqual(a.bugs, []);
  await p.evaluate(`setTimeout(() => { throw new Error('panne volontaire') }, 0)`);
  await attendre(() => a.bugs.length === 1, 'bug envoyé');
  assert.match(a.bugs[0].p_message, /panne volontaire/);
  assert.doesNotMatch(JSON.stringify(a.bugs), /lea@example|Léa/);
});

test('télécharger ses données puis supprimer son compte', async () => {
  await p.click('#breg');
  await p.click('[data-a=pg][data-x=compte]');
  const [f] = await Promise.all([p.waitForEvent('download'), p.click('[data-a=exporter]')]);
  assert.match(f.suggestedFilename(), /^kaizen-mes-donnees/);
  await p.click('[data-a=effacer]');
  await p.click('[data-a=effacer2]');
  // Sans invitation, on ne peut que se connecter
  await p.waitForSelector('[data-x=entrer]');
  assert.equal(await p.locator('[data-x=creer]').count(), 0);
  assert.equal(a.base.size, 0);
});
