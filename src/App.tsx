import { useCallback, useEffect, useState } from 'react';
import { CameraViewfinder } from './components/CameraViewfinder';
import { DetectionResults } from './components/DetectionResults';
import { SettingsScreen } from './components/SettingsScreen';
import {
  CAFE_SCENE_URL,
  DEFAULT_SETTINGS,
  DetectedObject,
  OpticSettings,
  SAMPLE_DETECTIONS,
  ScanResult,
  Screen,
} from './types';

const THEME_STORAGE_KEY = 'optic-theme';
const SETTINGS_STORAGE_KEY = 'optic-settings';

function loadInitialSettings(): OpticSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<OpticSettings>;
    return {
      showBoxLabels:
        typeof parsed.showBoxLabels === 'boolean'
          ? parsed.showBoxLabels
          : DEFAULT_SETTINGS.showBoxLabels,
      showConfidence:
        typeof parsed.showConfidence === 'boolean'
          ? parsed.showConfidence
          : DEFAULT_SETTINGS.showConfidence,
      minConfidence:
        typeof parsed.minConfidence === 'number' &&
        parsed.minConfidence >= 0 &&
        parsed.minConfidence <= 99
          ? Math.round(parsed.minConfidence)
          : DEFAULT_SETTINGS.minConfidence,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadInitialDark(): boolean {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
  } catch {
    return false;
  }
}

const SAMPLE_RESULT: ScanResult = {
  imageUrl: CAFE_SCENE_URL,
  imageAlt: 'Analyzed cafe table scene with four detected objects',
  objects: SAMPLE_DETECTIONS,
  isSampleScene: true,
};

export default function App() {
  const [screen, setScreen] = useState<Screen>('camera');
  const [previousScreen, setPreviousScreen] = useState<Screen>('camera');
  const [isDark, setIsDark] = useState<boolean>(loadInitialDark);
  const [settings, setSettings] = useState<OpticSettings>(loadInitialSettings);
  const [scanResult, setScanResult] = useState<ScanResult>(SAMPLE_RESULT);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [lastCapturePayload, setLastCapturePayload] = useState<{
    dataUrl: string;
    mimeType: string;
  } | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // ignore storage quota errors
    }
  }, [isDark]);

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore storage quota errors
    }
  }, [settings]);

  const openSettings = useCallback(() => {
    setPreviousScreen(screen);
    setScreen('settings');
  }, [screen]);

  const handleBackFromSettings = useCallback(() => {
    setScreen(previousScreen === 'settings' ? 'camera' : previousScreen);
  }, [previousScreen]);

  const handleUpdateSettings = useCallback((partial: Partial<OpticSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
  }, []);

  const handleCaptureSample = useCallback(() => {
    setLastCapturePayload(null);
    setScanResult(SAMPLE_RESULT);
    setIsAnalyzing(false);
    setScreen('results');
  }, []);

  const handleCaptureImage = useCallback(async (dataUrl: string, mimeType: string) => {
    setLastCapturePayload({ dataUrl, mimeType });
    setScanResult({
      imageUrl: dataUrl,
      imageAlt: 'Analyzed image with detected objects',
      objects: [],
      isSampleScene: false,
    });
    setIsAnalyzing(true);
    setScreen('results');

    try {
      const response = await fetch('/api/detect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: dataUrl, mimeType }),
      });

      const responseText = await response.text();
      let payload: { objects?: DetectedObject[]; error?: string } = {};
      if (responseText) {
        try {
          payload = JSON.parse(responseText) as {
            objects?: DetectedObject[];
            error?: string;
          };
        } catch {
          if (!response.ok) {
            throw new Error(
              `Detection service returned an error (HTTP ${response.status}). Please try again.`
            );
          }
          throw new Error('Detection service returned an unexpected response.');
        }
      }

      if (!response.ok) {
        throw new Error(payload.error || `Could not analyze image (HTTP ${response.status}).`);
      }

      setScanResult({
        imageUrl: dataUrl,
        imageAlt: `Analyzed image with ${(payload.objects ?? []).length} detected objects`,
        objects: Array.isArray(payload.objects) ? payload.objects : [],
        isSampleScene: false,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to analyze this image right now.';
      setScanResult({
        imageUrl: dataUrl,
        imageAlt: 'Uploaded image',
        objects: [],
        isSampleScene: false,
        error: message,
      });
    } finally {
      setIsAnalyzing(false);
    }
  }, []);

  const handleRetry = useCallback(() => {
    if (lastCapturePayload) {
      void handleCaptureImage(lastCapturePayload.dataUrl, lastCapturePayload.mimeType);
    }
  }, [handleCaptureImage, lastCapturePayload]);

  return (
    <div className="min-h-[100dvh] w-full bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
      {screen === 'camera' && (
        <CameraViewfinder
          isAnalyzing={isAnalyzing}
          onOpenSettings={openSettings}
          onCaptureSample={handleCaptureSample}
          onCaptureImage={handleCaptureImage}
        />
      )}

      {screen === 'results' && (
        <DetectionResults
          result={scanResult}
          settings={settings}
          isAnalyzing={isAnalyzing}
          onBack={() => setScreen('camera')}
          onOpenSettings={openSettings}
          onRetry={lastCapturePayload ? handleRetry : undefined}
        />
      )}

      {screen === 'settings' && (
        <SettingsScreen
          isDark={isDark}
          settings={settings}
          onToggleDark={() => setIsDark((prev) => !prev)}
          onUpdateSettings={handleUpdateSettings}
          onBack={handleBackFromSettings}
        />
      )}
    </div>
  );
}
