// Charge les scripts de calcul de l'appli dans un bac à sable, à une date fixe, sans navigateur.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

export function charger(maintenant = '2027-01-06T10:00:00') {
  class DateFixe extends Date {
    constructor(...a) {
      super(...(a.length ? a : [new Date(maintenant).getTime()]));
    }
    static now() {
      return new Date(maintenant).getTime();
    }
  }
  const rien = () => {};
  const page = { getElementById: () => null, addEventListener: rien, body: { dataset: {} } };
  const ctx = vm.createContext({
    console,
    structuredClone,
    setTimeout,
    clearTimeout,
    document: page,
    addEventListener: rien,
    navigator: {},
    window: {},
    Date: DateFixe,
  });
  vm.runInContext(
    'const ACTIONS = {}, ICONES = {}; let vue = "jour"; const afficher = () => {}, bulle = () => {}, bandeauInfo = () => {}, signalerBug = () => {};',
    ctx,
  );
  for (const f of [
    'moteur',
    'coach',
    'muscu',
    'routines',
    'ossature',
    'aliments',
    'marque',
    'noter',
    'objectif',
    'trajectoire',
    'garmin',
    'intervals',
    'rappels',
  ])
    vm.runInContext(readFileSync(new URL(`../../js/${f}.js`, import.meta.url), 'utf8'), ctx, {
      filename: f + '.js',
    });
  // Le détour par JSON donne des objets ordinaires, comparables avec assert
  return (code) => {
    const r = vm.runInContext(code, ctx);
    return r === undefined ? undefined : JSON.parse(JSON.stringify(r));
  };
}
