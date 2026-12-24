// Lecture d'un code-barres avec l'appareil photo. Le lecteur (zxing, 1 Mo) n'est chargé qu'au premier scan.
let lecteurCodes = null,
  camera = null; // { flux, piste, stop }

function chargerLecteur() {
  return (lecteurCodes ??= new Promise((ok, ko) => {
    const s = document.createElement('script');
    s.src = '/tiers/zxing/lecteur.js';
    s.onload = () => {
      ZXingWASM.setZXingModuleOverrides({ locateFile: (f) => '/tiers/zxing/' + f });
      ok();
    };
    s.onerror = () => {
      lecteurCodes = null;
      ko({ code: 'reseau' });
    };
    document.head.append(s);
  }));
}
async function lireCodeBarres(image) {
  await chargerLecteur();
  const r = await ZXingWASM.readBarcodes(image, {
    formats: ['EAN-13', 'EAN-8', 'UPC-A', 'UPC-E'],
    tryHarder: true,
    maxNumberOfSymbols: 1,
  });
  return r.find((x) => x.isValid && /^\d{8,14}$/.test(x.text))?.text || '';
}
function arreterCamera() {
  camera?.flux.getTracks().forEach((t) => t.stop());
  if (camera) camera.fini = true;
  camera = null;
}
async function demarrerCamera(video, trouve) {
  arreterCamera();
  if (!navigator.mediaDevices?.getUserMedia) throw { code: 'camera' };
  chargerLecteur().catch(() => {});
  const flux = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
  });
  // La fenêtre a pu être fermée pendant la demande d'autorisation
  if (!video.isConnected) {
    flux.getTracks().forEach((t) => t.stop());
    return;
  }
  const moi = (camera = { flux, piste: flux.getVideoTracks()[0], fini: false });
  video.srcObject = flux;
  await video.play().catch(() => {});
  // Mise au point continue quand le téléphone la propose
  if (moi.piste.getCapabilities?.().focusMode?.includes('continuous'))
    moi.piste.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
  const c = document.createElement('canvas'),
    x = c.getContext('2d', { willReadFrequently: true });
  while (!moi.fini) {
    const { videoWidth: L, videoHeight: H } = video;
    if (L) {
      // On ne lit que la zone du cadre, au centre
      const l = L * 0.86,
        h = Math.min(H * 0.5, l * 0.7),
        k = Math.min(1, 1100 / l);
      c.width = l * k;
      c.height = h * k;
      x.drawImage(video, (L - l) / 2, (H - h) / 2, l, h, 0, 0, c.width, c.height);
      const code = await lireCodeBarres(x.getImageData(0, 0, c.width, c.height));
      if (code && !moi.fini) {
        arreterCamera();
        navigator.vibrate?.(60);
        trouve(code);
        return;
      }
    }
    await new Promise((r) => setTimeout(r, 90));
  }
}
