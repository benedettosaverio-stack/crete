// Mise en route.
function demarrer(h) {
  const k = location.hash.slice(1);
  vue = ongletAvantMiseAJour() || vue;
  if (ONGLETS[k] || k === 'reglages') vue = k;
  if (h?.vue) {
    vue = h.vue;
    mois = h.mois;
    saisie = h.saisie || '';
    prepa = h.prep || null;
  }
  afficher();
  brancher().then(async () => {
    if (!db) return;
    lirePhoto();
    envoyerBugs();
    lireBugs();
    try {
      const s = await db.doc(cheminDoc('chat/main')).get();
      if (s.exists && !discussion.length) {
        discussion = structuredClone(s.data().l || []);
        afficher();
      }
    } catch {}
  });
  if (h?.ed) ouvrirEditeur(h.ed.w, h.ed.id);
}
