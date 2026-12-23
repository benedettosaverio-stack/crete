// Écran Coach.
function vueCoach() {
  const s = [
    'Adapte ma semaine, je suis fatigué',
    "Je ne peux pas m'entraîner demain",
    'Quelle stratégie pour ma prochaine course ?',
    'Analyse mes 4 dernières semaines',
  ];
  return `<div class="tt"><h2>Ton coach</h2>${discussion.length ? '<button data-a="vider">Nouvelle discussion</button>' : ''}</div>${discussion.length ? `<div id="fil">${discussion.map((m, i) => `<div class="bu ${m.r === 'user' ? 'moi' : ''}" ${i === discussion.length - 1 ? 'id="bu-fin"' : ''}>${echapper(m.t) || '<span class="mut">Ton coach regarde ton carnet…</span>'}</div>${m.p ? `<div class="prop"><b>${{ attente: 'Proposition', oui: 'Proposition appliquée', non: 'Proposition refusée' }[m.p.etat]}</b><ul>${m.p.txt.map((t) => `<li>${echapper(t)}</li>`).join('')}</ul>${m.p.etat === 'attente' ? `<div class="act"><button class="go" data-a="oui" data-x="${i}" ${coachOccupe ? 'disabled' : ''}>Appliquer</button><button data-a="non" data-x="${i}" ${coachOccupe ? 'disabled' : ''}>Refuser</button></div>` : ''}</div>` : ''}`).join('')}</div>` : `<p style="max-width:56ch">Ton coach connaît tes seuils, tes objectifs, ton calendrier et tes activités. Il peut déplacer, remplacer ou créer des séances, et tu valides chaque changement.</p><div class="sug">${s.map((x) => `<button data-a="dire" data-x="${echapper(x)}">${echapper(x)}</button>`).join('')}</div>`}
 <form id="saisie"><textarea id="msg" aria-label="Message au coach" placeholder="Écris à ton coach" maxlength="3000">${echapper(saisie)}</textarea>${coachOccupe ? '<button type="button" data-a="taire">Arrêter</button>' : '<button class="go">Envoyer</button>'}</form>`;
}
