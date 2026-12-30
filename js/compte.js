// Inscription, connexion, mot de passe.
let ecranCompte = 'accueil',
  erreurCompte = '',
  infoCompte = '',
  mailSaisi = '',
  compteOccupe = false,
  dejaLance = false;
// Inscriptions fermées : la base n'accepte que les adresses de prive.invitations.
// Le lien /?invitation=1 montre la création de compte à une personne invitée.
const INVITE = new URLSearchParams(location.search).has('invitation');
const messageErreurCompte = (e) => {
  const m = (e?.code || '') + ' ' + (e?.message || '');
  return /invalid_credentials|Invalid login/i.test(m)
    ? 'E-mail ou mot de passe incorrect.'
    : /email_not_confirmed/i.test(m)
      ? "Confirme d'abord ton e-mail : le lien est dans ta boîte."
      : /weak_password|at least/i.test(m)
        ? 'Mot de passe trop faible : 8 caractères minimum, évite les plus courants.'
        : /rate|429|over_email/i.test(m)
          ? "Trop d'essais. Attends quelques minutes."
          : /not_authorized|Database error saving|inscriptions/i.test(m)
            ? 'Les inscriptions sont fermées pour cette adresse.'
            : /already/i.test(m)
              ? 'Cette adresse a déjà un compte. Connecte-toi.'
              : /same_password/i.test(m)
                ? "Choisis un mot de passe différent de l'ancien."
                : /fetch|network/i.test(m)
                  ? 'Pas de réseau. Réessaie.'
                  : "Ça n'a pas marché. Réessaie dans un instant.";
};
const champMail = () =>
    `<label>E-mail<input id="a-mail" type="email" autocomplete="email" inputmode="email" required maxlength="200" value="${echapper(mailSaisi)}"></label>`,
  champMotDePasse = (n, l = 'Mot de passe') =>
    `<label style="margin-top:14px">${l}<input id="a-mdp" type="password" autocomplete="${n ? 'new-password' : 'current-password'}" required minlength="${n ? 8 : 1}" maxlength="72"></label>`;
function vueCompte() {
  if (ecranCompte === 'accueil')
    return `<div class="ob acc"><div class="obc">${LOGO}<h1>Le plan d'entraînement qui s'adapte à ta vie</h1><p>Course, vélo, natation, muscu ou tout autre sport. Réponds à quelques questions, ton coach IA écrit ta prépa et la réajuste avec toi.</p><div class="act">${INVITE ? `<button class="go gros" data-a="ecran" data-x="creer">Créer mon compte</button><button class="gros" data-a="ecran" data-x="entrer">J'ai déjà un compte</button>` : '<button class="go gros" data-a="ecran" data-x="entrer">Me connecter</button>'}</div></div><div class="sc">${dessinerEscalier(1)}</div></div>`;
  if (ecranCompte === 'mail')
    return `<div class="ob acc"><div class="obc"><h1>Regarde tes e-mails</h1><p>Un lien est parti vers <b>${echapper(mailSaisi)}</b>. ${echapper(infoCompte)}</p><p class="sm">Rien reçu après quelques minutes ? Vérifie les indésirables.</p><div class="act"><button class="gros" data-a="ecran" data-x="entrer">Aller à la connexion</button></div></div><div class="sc">${dessinerEscalier(0.5)}</div></div>`;
  const T = {
    creer: ['Crée ton compte', 'Créer mon compte'],
    entrer: ['Content de te revoir', 'Me connecter'],
    oubli: ['Mot de passe oublié', 'Recevoir un lien'],
    nouveau: ['Choisis un nouveau mot de passe', 'Enregistrer'],
  }[ecranCompte];
  return `<form class="ob" id="fauth"><div class="obh">${ecranCompte === 'nouveau' ? '' : `<button type="button" class="ic" data-a="ecran" data-x="accueil" aria-label="Retour">${signe('gauche')}</button>`}</div><div class="obq"><h1>${T[0]}</h1><div class="rep">${ecranCompte !== 'nouveau' ? champMail() : ''}${ecranCompte === 'oubli' ? '' : champMotDePasse(ecranCompte !== 'entrer')}${ecranCompte === 'creer' ? `<p class="sm" style="margin-top:6px">8 caractères minimum.</p><label class="cc"><input type="checkbox" id="a-ok" required><span>J'ai 15 ans ou plus, et j'accepte que mes données d'entraînement et de santé servent à écrire mon plan, y compris par une IA. <a href="/confidentialite.html" target="_blank" rel="noopener">En savoir plus</a></span></label>` : ''}</div><p class="et ko" role="alert">${echapper(erreurCompte)}</p>${ecranCompte === 'entrer' ? '<div class="act"><button type="button" class="nu" data-a="ecran" data-x="oubli">Mot de passe oublié ?</button></div>' : ''}</div><div class="obf"><button class="go gros" ${compteOccupe ? 'disabled' : ''}>${compteOccupe ? 'Un instant…' : T[1]}</button></div><div class="sc bas">${dessinerEscalier(0.12)}</div></form>`;
}
function afficherCompte() {
  document.body.dataset.v = 'ob';
  $('vue').innerHTML = vueCompte();
  scrollTo(0, 0);
}
function entrer(s) {
  if (dejaLance) return;
  dejaLance = true;
  CRETE.ouvrir(s);
  if (reponses.i === 0) reponses.i = 1;
  demarrer(null);
}
Object.assign(ACTIONS, {
  ecran: (x) => {
    mailSaisi = $('a-mail')?.value || mailSaisi;
    ecranCompte = x;
    erreurCompte = '';
    afficherCompte();
  },
  sortir: async () => {
    await quitterRappels();
    await sb.auth.signOut({ scope: 'local' });
    try {
      Object.keys(localStorage)
        .filter((k) => k.startsWith('crete-'))
        .forEach((k) => localStorage.removeItem(k));
    } catch {}
    location.replace('/');
  },
  chmdp: async () => {
    const { error } = await sb.auth.resetPasswordForEmail(CRETE.session.user.email, {
      redirectTo: location.origin + '/?recup=1',
    });
    bulle(error ? messageErreurCompte(error) : 'Un lien est parti vers ' + CRETE.session.user.email);
  },
  effacer2: async () => {
    dialogue.close();
    const { error } = await sb.rpc('supprimer_mon_compte');
    if (error) {
      bulle('La suppression a échoué. Réessaie.');
      return;
    }
    await ACTIONS.sortir();
  },
});
document.addEventListener('submit', async (e) => {
  if (e.target.id !== 'fauth') return;
  const m = $('a-mail')?.value.trim(),
    p = $('a-mdp')?.value,
    E = ecranCompte;
  mailSaisi = m || mailSaisi;
  erreurCompte = '';
  compteOccupe = true;
  document.querySelector('.obf button').disabled = true;
  let r;
  try {
    if (E === 'creer')
      r = await sb.auth.signUp({ email: m, password: p, options: { emailRedirectTo: location.origin } });
    else if (E === 'entrer') r = await sb.auth.signInWithPassword({ email: m, password: p });
    else if (E === 'oubli')
      r = await sb.auth.resetPasswordForEmail(m, { redirectTo: location.origin + '/?recup=1' });
    else r = await sb.auth.updateUser({ password: p });
  } catch (x) {
    r = { error: x };
  }
  compteOccupe = false;
  if (r.error) {
    erreurCompte = messageErreurCompte(r.error);
    afficherCompte();
    return;
  }
  if (E === 'creer' && !r.data.session) {
    ecranCompte = 'mail';
    infoCompte = 'Touche-le pour confirmer ton adresse, puis connecte-toi.';
    afficherCompte();
  } else if (E === 'oubli') {
    ecranCompte = 'mail';
    infoCompte = 'Il te permet de choisir un nouveau mot de passe.';
    afficherCompte();
  } else if (E === 'nouveau') {
    const { data } = await sb.auth.getSession();
    history.replaceState(null, '', '/');
    entrer(data.session);
  } else entrer(r.data.session);
});
{
  const q = new URLSearchParams(location.search + '&' + location.hash.slice(1)),
    err = q.get('error_code') || q.get('error'),
    recup = q.has('recup');
  sb.auth.onAuthStateChange((ev, s) => {
    if (ev === 'TOKEN_REFRESHED' && s) CRETE.session = s;
    else if (ev === 'SIGNED_OUT' && dejaLance) setTimeout(() => location.replace('/'), 0);
  });
  sb.auth.getSession().then(
    ({ data }) => {
      if (data.session && recup) {
        ecranCompte = 'nouveau';
        afficherCompte();
      } else if (data.session) {
        if (location.search)
          history.replaceState(null, '', '/' + (location.hash.includes('=') ? '' : location.hash));
        entrer(data.session);
      } else {
        if (err || recup) {
          ecranCompte = 'entrer';
          erreurCompte =
            "Ce lien a expiré, a déjà servi, ou s'ouvre dans un autre navigateur. Connecte-toi, ou demande-en un autre.";
        }
        afficherCompte();
      }
    },
    () => {
      erreurCompte = 'Pas de réseau. Réessaie.';
      ecranCompte = 'entrer';
      afficherCompte();
    },
  );
}
