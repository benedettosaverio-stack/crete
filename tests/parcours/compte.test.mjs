// Compte, routines, séances et mise à jour de l’appli.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { MOTEUR, attendre, compteDeLea, dansUnAn, ouvrirAppli } from './outils.mjs';

let a, p;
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
  await compteDeLea(a);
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
  // Lancée il y a deux heures, dernier geste il y a une heure : elle s'arrête à ce dernier geste
  await p.evaluate(
    'live.deb = Date.now() - 120 * 6e4, seances[live.id] = { ...seances[live.id], deb: live.deb, vu: Date.now() - 60 * 6e4, efv: [1, 1] }',
  );
  await p.click('[data-a=lfin]');
  assert.match(await p.innerText('.rpo'), /dernier geste/);
  assert.equal(await p.inputValue('#rp-m'), '60');
  const id = await p.evaluate('rapport.id'),
    fait = () => a.base.get('w/' + id).fait;
  await p.click('#rap .rph [data-a=rpferme]');
  // Corriger la durée depuis la fiche, puis vider la case pour revenir en arrière
  await p.evaluate(`ouvrirFiche('${id}')`);
  await p.click('[data-a=duree]');
  await p.fill('#rp-m', '48');
  await p.press('#rp-m', 'Tab');
  await attendre(() => fait().m === 48 && fait().main === 1, 'durée corrigée');
  assert.equal(await p.locator('.rpo').count(), 0);
  assert.match(await p.innerText('#rap .rond_'), /48/);
  await p.fill('#rp-m', '');
  await p.press('#rp-m', 'Tab');
  await attendre(() => fait().m === 60 && !fait().main, 'durée d’origine');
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
  await p.click('dialog [data-a=lgo]');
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

test("l'appli restée ouverte charge seule la nouvelle version, sans rien couper", async () => {
  let v = 'aaaaaaa';
  const js = (body) => ({ contentType: 'application/javascript', body });
  await p.route('**/js/version.js', (r) => r.fulfill(js(`const VERSION = '${v}';\n`)));
  await p.route('**/code/appli.*', async (r) => {
    const code = await (await r.fetch()).text();
    await r.fulfill(js(code.replace('VERSION="local"', `VERSION="${v}"`)));
  });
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
  await p.unroute('**/code/appli.*');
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
