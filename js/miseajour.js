// Une appli posée sur l'écran d'accueil reste ouverte des jours en mémoire :
// à chaque retour, on regarde si une version plus récente est en ligne et on la charge.
let versionEnLigne = '',
  dernierControle = 0;
const DELAI_CONTROLE = 20e3;

// Rien ne doit se perdre : on attend que l'écran soit au repos
const auRepos = () =>
  !document.hidden &&
  !document.querySelector('dialog[open]') &&
  !live &&
  !prepa &&
  !coachOccupe &&
  !saisie.trim() &&
  !Object.values(brouillons).some((t) => t.trim()) &&
  !attente &&
  $('bul')?.hidden !== false &&
  document.body.dataset.v !== 'ob' &&
  !document.activeElement?.matches('input, textarea, select');

function passerALaNouvelle() {
  if (!versionEnLigne || versionEnLigne === VERSION || !auRepos()) return;
  try {
    // Un seul essai par version, pour ne jamais tourner en boucle
    if (sessionStorage.getItem('kaizen-maj') === versionEnLigne) return;
    sessionStorage.setItem('kaizen-maj', versionEnLigne);
    sessionStorage.setItem('kaizen-onglet', vue);
  } catch {
    return;
  }
  location.reload();
}
async function chercherNouvelle() {
  if (VERSION === 'local' || document.hidden) return;
  if (Date.now() - dernierControle > DELAI_CONTROLE) {
    dernierControle = Date.now();
    try {
      const r = await fetch('js/version.js', { cache: 'no-store' });
      if (r.ok) versionEnLigne = /'([\w-]+)'/.exec((await r.text()).split('VERSION')[1])?.[1] || '';
    } catch {}
  }
  passerALaNouvelle();
}
document.addEventListener('visibilitychange', chercherNouvelle);
addEventListener('pageshow', (e) => e.persisted && chercherNouvelle());
// Une feuille était ouverte au retour : on attend qu'elle se referme
$('dlg').addEventListener('close', () => setTimeout(passerALaNouvelle, 400));
// Onglet à rouvrir après une mise à jour
function ongletAvantMiseAJour() {
  try {
    const v = sessionStorage.getItem('kaizen-onglet');
    sessionStorage.removeItem('kaizen-onglet');
    return ONGLETS[v] || v === 'reglages' ? v : '';
  } catch {
    return '';
  }
}
