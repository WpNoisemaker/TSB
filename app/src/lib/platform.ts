// Device features live here only, so a native wrapper (Capacitor) can swap them later without touching screens.
export type Scanner = { stop: () => void };

/** Camera QR scanning. Uses the browser's BarcodeDetector where it exists (Android Chrome), jsQR elsewhere (iOS Safari). */
export async function startScanner(video: HTMLVideoElement, onCode: (text: string) => void): Promise<Scanner> {
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false });
  video.srcObject = stream;
  video.setAttribute('playsinline', 'true');
  video.muted = true;
  await video.play();
  type BD = { detect: (s: CanvasImageSource) => Promise<{ rawValue: string }[]> };
  const Native = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => BD }).BarcodeDetector;
  const detector = Native ? new Native({ formats: ['qr_code'] }) : null;
  const jsQR = detector ? null : (await import('jsqr')).default;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  let live = true;
  const tick = async () => {
    if (!live) return;
    if (video.readyState >= 2) {
      try {
        let text = '';
        if (detector) text = (await detector.detect(video))[0]?.rawValue || '';
        else {
          const w = 480, h = Math.round((video.videoHeight / video.videoWidth) * w) || 640;
          canvas.width = w; canvas.height = h;
          ctx.drawImage(video, 0, 0, w, h);
          text = jsQR!(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' })?.data || '';
        }
        if (text) { live = false; onCode(text); return; }
      } catch { /* keep trying */ }
    }
    setTimeout(tick, 160);
  };
  tick();
  return { stop: () => { live = false; stream.getTracks().forEach((t) => t.stop()); } };
}

/** "…/c/AbCd2-…" → the card token, or '' if it isn't a TSB Card. */
export function cardToken(text: string) {
  const m = text.trim().match(/\/c\/([A-Za-z0-9-]{10,24})\/?(?:[?#].*)?$/);
  return m ? m[1] : '';
}

export async function share(data: { title: string; text?: string; url: string }) {
  if (navigator.share) {
    try { await navigator.share(data); return 'shared'; } catch { return 'cancelled'; }
  }
  await navigator.clipboard?.writeText(data.url);
  return 'copied';
}

export const copy = (s: string) => navigator.clipboard?.writeText(s);
export const openExternal = (url: string) => window.open(url, '_blank', 'noopener');
export const canNotify = () => 'Notification' in window;
export async function askNotifications() {
  if (!canNotify()) return 'unsupported';
  return Notification.requestPermission();
}
export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Read a contacts file (.vcf) exported from the phone. */
export function parseVcf(text: string) {
  return text.split(/END:VCARD/i).map((block) => {
    const get = (k: string) => block.match(new RegExp(`^${k}[^:\\n]*:(.*)$`, 'im'))?.[1]?.trim() || '';
    return { name: get('FN'), email: get('EMAIL'), phone: get('TEL'), role: [get('TITLE'), get('ORG').replace(/;/g, ' ')].filter(Boolean).join(', ') };
  }).filter((c) => c.name);
}
