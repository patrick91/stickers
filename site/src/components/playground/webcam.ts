import { useCallback, useEffect, useRef, useState } from 'react';
import type { StickerEngine } from '@patrick91/stickers';

type CameraState = { phase: 'idle' | 'requesting' | 'live'; error?: string };

function cameraMessage(error: unknown) {
  switch (error instanceof Error ? error.name : '') {
    case 'NotAllowedError': return 'Camera access was not granted. Check your browser’s camera permissions and try again.';
    case 'NotFoundError': return 'No camera was found.';
    case 'NotReadableError': return 'The camera is unavailable. It may be in use by another app.';
    default: return 'Could not start the camera. The sticker still works without it.';
  }
}

export function useWebcamMirror(engine: StickerEngine | null) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const session = useRef<(() => void) | null>(null);
  const [state, setState] = useState<CameraState>({ phase: 'idle' });

  const stop = useCallback(() => {
    const dispose = session.current;
    if (!dispose) return;
    session.current = null;
    dispose();
    setState({ phase: 'idle' });
  }, []);

  useEffect(() => {
    const whenHidden = () => { if (document.hidden) stop(); };
    document.addEventListener('visibilitychange', whenHidden);
    window.addEventListener('pagehide', stop);
    return () => {
      document.removeEventListener('visibilitychange', whenHidden);
      window.removeEventListener('pagehide', stop);
      stop();
    };
  }, [engine, stop]);

  function start(onLive: () => void) {
    const video = videoRef.current;
    if (!engine || !video || session.current) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setState({ phase: 'idle', error: 'Camera access needs a supported browser and a secure page.' });
      return;
    }

    let tracks: MediaStreamTrack[] = [];
    let frame = 0;
    let live = false;
    let lastUpload = -Infinity;
    let lastTime = -1;
    const dispose = () => {
      cancelAnimationFrame(frame);
      for (const track of tracks) {
        track.removeEventListener('ended', ended);
        track.stop();
      }
      video.pause();
      video.srcObject = null;
      engine.setMirrorSource(null);
    };
    const fail = (message: string) => {
      if (session.current !== dispose) return;
      stop();
      setState({ phase: 'idle', error: message });
    };
    const ended = () => fail('The camera stopped. You can turn it back on.');
    session.current = dispose;
    setState({ phase: 'requesting' });

    const upload = (now: number) => {
      if (session.current !== dispose) return;
      // A muted inline video can be used without displaying the camera feed. Sample at no more
      // than 30 fps and skip stale frames rather than re-uploading on each engine redraw.
      if (video.readyState >= 2 && video.currentTime !== lastTime && now - lastUpload >= 32) {
        if (!engine.setMirrorSource(video, { flipX: true })) {
          fail('Could not use the camera as a reflection. The sticker still works without it.');
          return;
        }
        lastUpload = now;
        lastTime = video.currentTime;
        if (!live) {
          live = true;
          onLive();
          setState({ phase: 'live' });
        }
      }
      frame = requestAnimationFrame(upload);
    };

    void (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 24, max: 30 } },
          audio: false,
        });
        const captured = stream.getTracks();
        if (session.current !== dispose) {
          captured.forEach(track => track.stop());
          return;
        }
        tracks = captured;
        for (const track of tracks) track.addEventListener('ended', ended, { once: true });
        video.srcObject = stream;
        await video.play();
        if (session.current === dispose) frame = requestAnimationFrame(upload);
      } catch (error) {
        fail(cameraMessage(error));
      }
    })();
  }

  return { ...state, videoRef, start, stop };
}
