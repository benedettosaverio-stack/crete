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
  return `<div class="prop ${p.etat}"><b>${{ attente: 'Je te propose', oui: '✓ Appliqué', non: 'Refusé' }[p.etat]}</b><ul>${p.txt.map((t) => `<li>${echapper(t)}</li>`).join('')}</ul>${p.etat === 'attente' ? `<div class="act"><button class="go" data-a="oui" data-x="${i}" ${off}>Appliquer</button><button data-a="non" data-x="${i}" ${off}>Refuser</button></div>` : ''}</div>`;
}
function vueCoach() {
  const idees = [
    ['calme', 'Adapte ma semaine, je suis fatigué'],
    ['calendrier', "Je ne peux pas m'entraîner demain"],
    ['comp', 'Quelle stratégie pour ma prochaine course ?'],
    ['forme', 'Analyse mes 4 dernières semaines'],
  ];
  const fil = discussion.length
    ? `<div id="fil">${discussion
        .map((m, i) => {
          const fin = i === discussion.length - 1 ? 'id="bu-fin"' : '';
          return m.r === 'user'
            ? `<div class="bu moi" ${fin}>${echapper(m.t)}</div>`
            : `<div class="dit">${signature}<div><div class="bu" ${fin}>${texteCoach(m.t) || ATTENTE_COACH}</div>${m.p ? propositionHtml(m.p, i) : ''}</div></div>`;
        })
        .join('')}</div>`
    : `<div class="acc">${signature}<p>Je connais tes seuils, tes objectifs et ton calendrier. Demande-moi un changement : rien ne bouge sans ton accord.</p></div><div class="idees">${idees.map(([ic, x]) => `<button data-a="dire" data-x="${echapper(x)}">${icone(ic)}<span>${echapper(x)}</span></button>`).join('')}</div>`;
  return `<div class="tt"><h2>Ton coach</h2>${boutonTon()}${discussion.length ? '<button class="ecr" data-a="vider" aria-label="Nouvelle discussion"><svg class="i" viewBox="1.5 -1.5 24 24" aria-hidden="true"><path d="M12 4H5v15h15v-7M10 14l1-4 8-8 3 3-8 8z"/></svg></button>' : ''}</div>${fil}
 <form id="saisie"><div><textarea id="msg" rows="1" aria-label="Message au coach" placeholder="Écris à ton coach" maxlength="3000">${echapper(saisie)}</textarea>${coachOccupe ? '<button type="button" class="env" data-a="taire" aria-label="Arrêter"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 8h8v8H8z"/></svg></button>' : '<button class="env" aria-label="Envoyer"><svg class="i" viewBox="0 .5 24 24" aria-hidden="true"><path d="M12 20V5M5 12l7-7 7 7"/></svg></button>'}</div></form>`;
}
