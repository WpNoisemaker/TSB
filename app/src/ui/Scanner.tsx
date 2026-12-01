import { useEffect, useRef, useState } from 'react';
import { startScanner, type Scanner as S } from '../lib/platform';

/** Camera view with the gold-cornered frame. Calls onCode once with the decoded text. */
export function Scanner({ onCode, hint = 'Looking for your card…' }: { onCode: (text: string) => void; hint?: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [err, setErr] = useState('');
  const cb = useRef(onCode);
  cb.current = onCode;
  useEffect(() => {
    let s: S | null = null, dead = false;
    if (!navigator.mediaDevices?.getUserMedia) { setErr('This browser can’t open the camera.'); return; }
    startScanner(video.current!, (t) => cb.current(t))
      .then((x) => { if (dead) x.stop(); else s = x; })
      .catch(() => setErr('Allow camera access to scan, or type the code instead.'));
    return () => { dead = true; s?.stop(); };
  }, []);
  return (
    <div className="scan">
      <video ref={video} aria-label="Camera" />
      <div className="scan__frame" aria-hidden="true"><i /><i /><i /><i /><span className="scan__line" /></div>
      <p className="scan__pill" role="status">{err || hint}</p>
    </div>
  );
}
