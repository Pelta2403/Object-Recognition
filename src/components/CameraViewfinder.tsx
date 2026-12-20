import React, { useEffect, useRef, useState } from 'react';
import { CAFE_SCENE_URL } from '../types';

interface CameraViewfinderProps {
  isAnalyzing: boolean;
  historyCount: number;
  onOpenSettings: () => void;
  onOpenHistory: () => void;
  onCaptureSample: () => void;
  onCaptureImage: (dataUrl: string, mimeType: string) => void;
}

export const CameraViewfinder: React.FC<CameraViewfinderProps> = ({
  isAnalyzing,
  historyCount,
  onOpenSettings,
  onOpenHistory,
  onCaptureSample,
  onCaptureImage,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [isLiveCamera, setIsLiveCamera] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [imageFailed, setImageFailed] = useState(false);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsLiveCamera(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  useEffect(() => {
    if (isLiveCamera && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [isLiveCamera]);

  const toggleLiveCamera = async () => {
    setCameraError(null);
    if (isLiveCamera) {
      stopCamera();
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Camera unavailable');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setIsLiveCamera(true);
    } catch {
      setCameraError('Camera access denied');
      setIsLiveCamera(false);
    }
  };

  const handleCapture = () => {
    if (isAnalyzing) return;

    if (
      isLiveCamera &&
      videoRef.current &&
      videoRef.current.readyState >= 2 &&
      videoRef.current.videoWidth > 0
    ) {
      const video = videoRef.current;
      const canvas = document.createElement('canvas');
      const maxDim = 1280;
      const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
      canvas.width = Math.round(video.videoWidth * scale);
      canvas.height = Math.round(video.videoHeight * scale);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
        stopCamera();
        onCaptureImage(dataUrl, 'image/jpeg');
        return;
      }
    }

    onCaptureSample();
  };

  const handleUploadClick = () => {
    if (isAnalyzing) return;
    fileInputRef.current?.click();
  };

  const resizeImageFile = (file: File): Promise<{ dataUrl: string; mimeType: string }> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read the selected image file.'));
      reader.onload = () => {
        if (typeof reader.result !== 'string') {
          reject(new Error('Could not read the selected image file.'));
          return;
        }
        const rawDataUrl = reader.result;
        const img = new Image();
        img.onerror = () => {
          const fallbackMime =
            file.type && file.type.startsWith('image/') ? file.type : 'image/jpeg';
          resolve({ dataUrl: rawDataUrl, mimeType: fallbackMime });
        };
        img.onload = () => {
          try {
            const maxDim = 1280;
            const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
            canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              const fallbackMime =
                file.type && file.type.startsWith('image/') ? file.type : 'image/jpeg';
              resolve({ dataUrl: rawDataUrl, mimeType: fallbackMime });
              return;
            }
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            resolve({
              dataUrl: canvas.toDataURL('image/jpeg', 0.86),
              mimeType: 'image/jpeg',
            });
          } catch {
            const fallbackMime =
              file.type && file.type.startsWith('image/') ? file.type : 'image/jpeg';
            resolve({ dataUrl: rawDataUrl, mimeType: fallbackMime });
          }
        };
        img.src = rawDataUrl;
      };
      reader.readAsDataURL(file);
    });
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const { dataUrl, mimeType } = await resizeImageFile(file);
      stopCamera();
      onCaptureImage(dataUrl, mimeType);
    } catch {
      setCameraError('Could not load photo');
    }
  };

  const statusText = isAnalyzing
    ? 'Analyzing...'
    : cameraError
      ? cameraError
      : isLiveCamera
        ? 'Live camera'
        : 'Ready to scan';

  return (
    <div className="min-h-[100dvh] w-full max-w-md mx-auto flex flex-col justify-between bg-light-surface dark:bg-dark-surface px-page-margin py-gutter-lg gap-gutter-md animate-surface-in">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
      />

      {/* Top Bar: Settings (left), Brand Title (center), Upload Icon (top-right) */}
      <header className="flex items-center justify-between gap-gutter-md">
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Settings"
          className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant transition-colors duration-state-change ease-state-change hover:bg-light-surface-container dark:hover:bg-dark-surface-container-highest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer shrink-0"
        >
          <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
            settings
          </span>
        </button>

        <div className="flex items-center gap-gutter-sm">
          <span className="w-2.5 h-2.5 rounded-full bg-accent" aria-hidden="true" />
          <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
            Optic
          </h1>
        </div>

        <button
          type="button"
          onClick={handleUploadClick}
          disabled={isAnalyzing}
          aria-label="Upload photo"
          className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary border border-light-outline-variant dark:border-dark-outline-variant transition-colors duration-state-change ease-state-change hover:bg-light-surface-container dark:hover:bg-dark-surface-container-highest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50 cursor-pointer shrink-0"
        >
          <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
            upload
          </span>
        </button>
      </header>

      {/* Large Camera Viewfinder */}
      <main className="flex-1 flex flex-col justify-center">
        <div className="relative w-full aspect-[3/4] rounded-xl overflow-hidden bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant">
          {isLiveCamera ? (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />
          ) : imageFailed ? (
            <div className="w-full h-full flex flex-col items-center justify-center gap-gutter-sm bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant px-gutter-xl text-center">
              <span className="material-symbols-outlined text-[40px]" aria-hidden="true">
                photo_camera
              </span>
              <p className="font-body text-body-md">
                Upload a photo or start your live camera to detect objects.
              </p>
            </div>
          ) : (
            <img
              src={CAFE_SCENE_URL}
              alt="Live camera viewfinder preview showing a cafe table with a laptop, espresso cup, succulent plant, and eyeglasses"
              referrerPolicy="no-referrer"
              onError={() => setImageFailed(true)}
              className="w-full h-full object-cover"
            />
          )}

          {/* Minimal Viewfinder Corner Reticle */}
          <div className="pointer-events-none absolute inset-gutter-lg" aria-hidden="true">
            <div className="absolute top-0 left-0 w-6 h-6 border-t-2 border-l-2 border-light-on-primary rounded-tl-sm" />
            <div className="absolute top-0 right-0 w-6 h-6 border-t-2 border-r-2 border-light-on-primary rounded-tr-sm" />
            <div className="absolute bottom-0 left-0 w-6 h-6 border-b-2 border-l-2 border-light-on-primary rounded-bl-sm" />
            <div className="absolute bottom-0 right-0 w-6 h-6 border-b-2 border-r-2 border-light-on-primary rounded-br-sm" />
          </div>

          {/* Subtle Scrimmed Status Pill */}
          <div className="absolute top-gutter-lg left-1/2 -translate-x-1/2 px-gutter-md py-gutter-xs rounded-full bg-dark-scrim/70 flex items-center gap-gutter-xs backdrop-blur-sm">
            <span
              className={`w-2 h-2 rounded-full ${cameraError ? 'bg-box-amber' : 'bg-accent'}`}
              aria-hidden="true"
            />
            <span className="font-label text-label-sm text-dark-on-surface whitespace-nowrap">
              {statusText}
            </span>
          </div>

          {/* Subtle Scan History Button inside Viewfinder */}
          <button
            type="button"
            onClick={onOpenHistory}
            aria-label={`Scan history (${historyCount} saved)`}
            title="Scan history"
            className="absolute bottom-gutter-lg left-gutter-lg inline-flex items-center justify-center w-11 h-11 rounded-full bg-dark-scrim/65 text-dark-on-surface border border-light-on-primary/20 backdrop-blur-sm transition-colors duration-state-change ease-state-change hover:bg-dark-scrim/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer"
          >
            <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
              history
            </span>
          </button>

          {/* Subtle Live Camera Toggle inside Viewfinder */}
          <button
            type="button"
            onClick={toggleLiveCamera}
            aria-label={isLiveCamera ? 'Stop live camera' : 'Use live camera'}
            title={isLiveCamera ? 'Stop live camera' : 'Use live camera'}
            className="absolute bottom-gutter-lg right-gutter-lg inline-flex items-center justify-center w-11 h-11 rounded-full bg-dark-scrim/65 text-dark-on-surface border border-light-on-primary/20 backdrop-blur-sm transition-colors duration-state-change ease-state-change hover:bg-dark-scrim/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer"
          >
            <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
              {isLiveCamera ? 'videocam_off' : 'videocam'}
            </span>
          </button>
        </div>
      </main>

      {/* Bottom Capture Controls */}
      <footer className="flex flex-col items-center gap-gutter-sm pb-gutter-sm">
        <button
          type="button"
          onClick={handleCapture}
          disabled={isAnalyzing}
          className="inline-flex items-center justify-center gap-gutter-sm w-full py-gutter-lg px-gutter-xl rounded-full bg-light-primary-container text-light-on-primary-container font-label text-label-lg transition-all duration-state-change ease-state-change hover:bg-light-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 active:scale-95 disabled:opacity-60 cursor-pointer whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
            photo_camera
          </span>
          <span>{isAnalyzing ? 'Analyzing...' : 'Capture'}</span>
        </button>
      </footer>
    </div>
  );
};
