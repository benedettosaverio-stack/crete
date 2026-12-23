// Mise en route.
function demarrer(h){const k=location.hash.slice(1);if(VUES[k]||k==='reglages')vue=k;if(h?.vue){vue=h.vue;mois=h.mois;saisie=h.saisie||'';prep=h.prep||null}rendre();brancher().then(async()=>{if(!db)return;lirePhoto();try{const s=await db.doc(ch_('chat/main')).get();if(s.exists&&!fil.length){fil=structuredClone(s.data().l||[]);rendre()}}catch{}});if(h?.ed)editer(h.ed.w,h.ed.id)}
