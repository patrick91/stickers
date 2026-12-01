import type { useWebcamMirror } from './webcam';

export function WebcamMirror({ camera, available, onLive }: {
  camera: ReturnType<typeof useWebcamMirror>;
  available: boolean;
  onLive: () => void;
}) {
  const { phase, error, videoRef, start, stop } = camera;
  return (
    <div className="wb-camera" data-phase={phase}>
      <div className="wb-camera-copy">
        <h3>Webcam mirror</h3>
        <p>See yourself in the mirror finish. Video stays on your device.</p>
      </div>
      <button className="wb-button" type="button" disabled={!available}
        onClick={() => phase === 'idle' ? start(onLive) : stop()}>
        {phase === 'idle' ? 'Turn on camera' : phase === 'requesting' ? 'Cancel camera request' : 'Turn off camera'}
      </button>
      <p className="wb-camera-status" role="status">
        {error ?? (phase === 'live' ? 'Camera on' : phase === 'requesting' ? 'Waiting for the camera…' : '')}
      </p>
      <video className="wb-camera-video" ref={videoRef} aria-hidden="true" muted playsInline disablePictureInPicture />
    </div>
  );
}
