// Animation de lancement : une fois par ouverture de l'appli, et un toucher la passe.
{
  const passer = () => document.documentElement.classList.add('deja-lance');
  try {
    if (sessionStorage.getItem('kaizen-lance')) passer();
    sessionStorage.setItem('kaizen-lance', '1');
  } catch {}
  addEventListener('pointerdown', passer, { once: true });
  addEventListener('animationend', (e) => e.animationName === 'lancement-fin' && passer());
}
