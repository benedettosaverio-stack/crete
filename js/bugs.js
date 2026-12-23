// Journal des bugs : capte les erreurs, les envoie sans donnée personnelle, et les montre au propriétaire.
const BUGS = { file: [], vus: new Set(), liste: null };

function signalerBug(message, detail = '') {
  const m = String(message || '').slice(0, 300);
  // Coupures réseau, extensions du navigateur et avertissements sans effet : pas des bugs de l'appli
  if (!m || /ResizeObserver|Failed to fetch|NetworkError|Load failed|AbortError/i.test(m)) return;
  if (/(chrome|moz|safari-web)-extension:/.test(detail) || BUGS.vus.has(m) || BUGS.vus.size >= 10) return;
  BUGS.vus.add(m);
  BUGS.file.push([m, String(detail).slice(0, 1500)]);
  envoyerBugs();
}

async function envoyerBugs() {
  // Avant la connexion, la file attend : seuls les comptes connectés peuvent signaler
  if (typeof CRETE === 'undefined' || !CRETE.session) return;
  while (BUGS.file.length) {
    const [p_message, p_detail] = BUGS.file.shift();
    try {
      await CRETE.sb.rpc('signaler_bug', {
        p_message,
        p_detail,
        p_version: VERSION,
        p_appareil: navigator.userAgent,
        p_ecran: document.body.dataset.v || '',
      });
    } catch {
      return;
    }
  }
}

// Renvoie null pour tous les comptes, sauf celui du propriétaire
async function lireBugs() {
  try {
    const { data } = await CRETE.sb.rpc('lire_bugs');
    BUGS.liste = Array.isArray(data) ? data : null;
    if (BUGS.liste) afficher();
  } catch {}
}

function pageBugs() {
  const L = BUGS.liste || [];
  if (!L.length) return '<p>Aucun bug signalé. Tout roule.</p>';
  return `<p class="mut">Les erreurs rencontrées sur tous les téléphones. Copie-les à Claude pour les faire corriger.</p>
    <div class="act"><button class="go" data-a="copierBugs">Copier la liste</button></div>
    ${L.map(
      (
        b,
      ) => `<article class="rt" style="--c:var(--ko)"><h3 style="overflow-wrap:anywhere">${echapper(b.message)}</h3>
      <p class="mut sm">${b.nb} fois, la dernière le ${new Date(b.dernier).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}, écran ${echapper(b.ecran)}</p>
      <div class="act"><button data-a="bugCorrige" data-x="${+b.id}">C'est corrigé</button></div></article>`,
    ).join('')}`;
}

addEventListener('error', (e) => {
  if (e.message) signalerBug(e.message, e.error?.stack || `${e.filename}:${e.lineno}:${e.colno}`);
});
addEventListener('unhandledrejection', (e) => {
  const r = e.reason;
  signalerBug(r?.message || (r?.code ? 'Promesse rejetée : ' + r.code : r), r?.stack);
});
