// Écran Coach.
// Le texte de l'IA est échappé, puis on garde seulement le gras et les puces
const texteCoach = (t) =>
  echapper(t)
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/^#+ (.+)$/gm, '<b>$1</b>')
    .replace(/^[-*] /gm, '• ')
    .replace(/\*\*/g, '');
const ATTENTE_COACH =
    '<span class="pts" aria-label="Ton coach regarde ton carnet"><i></i><i></i><i></i></span>',
  signature = '<svg class="kb" aria-hidden="true"><use href="#kz"/></svg>';
function propositionHtml(p, i) {
  const off = coachOccupe ? 'disabled' : '';
  return `<div class="prop ${p.etat}"><b>${(p.k === 'fait' ? { attente: 'Je note ça ?', oui: 'Noté dans ton calendrier', non: 'Pas noté' } : { attente: 'Je te propose', oui: 'Appliqué', non: 'Refusé' })[p.etat]}</b><ul>${p.txt.map((t) => `<li>${echapper(t)}</li>`).join('')}</ul>${p.etat === 'attente' ? `<div class="act"><button class="go" data-a="oui" data-x="${i}" ${off}>${p.k === 'fait' ? 'Noter' : 'Appliquer'}</button><button data-a="non" data-x="${i}" ${off}>${p.k === 'fait' ? 'Non' : 'Refuser'}</button></div>` : ''}</div>`;
}
function vueCoach() {
  if (!sujet) return vueListeDiscussions();
  const S = SUJETS[sujet],
    F = filDe(sujet),
    ecrit = coachOccupe === sujet;
  let jour = '';
  const fil = F.length
    ? `<div id="fil">${F.map((m, i) => {
        const fin = i === F.length - 1 ? 'id="bu-fin"' : '',
          j = m.q ? jourMessage(m.q) : '',
          sep = j && j !== jour ? `<p class="quand">${j}</p>` : '';
        jour = j || jour;
        return (
          sep +
          (m.r === 'user'
            ? `<div class="bu moi" ${fin}>${echapper(m.t)}</div>${appelleALAide(m.t) ? carteAide() : ''}`
            : `<div class="dit">${signature}<div><div class="bu" ${fin}>${texteCoach(m.t) || ATTENTE_COACH}</div>${m.p ? propositionHtml(m.p, i) : ''}</div></div>`)
        );
      }).join('')}</div>`
    : `<div class="acc">${signature}<p>${S.acc}</p></div><div class="idees">${S.idees.map(([ic, x]) => `<button data-a="dire" data-x="${echapper(x)}">${icone(ic)}<span>${echapper(x)}</span></button>`).join('')}</div>`;
  return `<div class="tt dtete" style="--c:var(--${S.c})"><button class="ecr" data-a="discs" aria-label="Toutes les discussions">${signe('gauche')}</button><i class="pav">${icone(S.ic)}</i><h2>${S.n}</h2>${F.length ? `<button class="ecr" data-a="vider" aria-label="Effacer cette discussion">${icone('corbeille')}</button>` : ''}</div>${fil}
 <form id="saisie"><div><textarea id="msg" rows="1" enterkeyhint="send" aria-label="Message au coach" placeholder="Écris à ton coach" maxlength="3000">${echapper(saisie)}</textarea>${ecrit ? '<button type="button" class="env" data-a="taire" aria-label="Arrêter"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 8h8v8H8z"/></svg></button>' : '<button class="env" aria-label="Envoyer"><svg class="i" viewBox="0 .5 24 24" aria-hidden="true"><path d="M12 20V5M5 12l7-7 7 7"/></svg></button>'}</div></form>`;
}
