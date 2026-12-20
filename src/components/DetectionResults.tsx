import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BOX_COLOR_CLASSES, OpticSettings, ScanResult } from '../types';

interface DetectionResultsProps {
  result: ScanResult;
  settings: OpticSettings;
  isAnalyzing: boolean;
  isSaved: boolean;
  backLabel?: string;
  onBack: () => void;
  onOpenSettings: () => void;
  onSaveScan?: () => void;
  onRetry?: () => void;
}

export const DetectionResults: React.FC<DetectionResultsProps> = ({
  result,
  settings,
  isAnalyzing,
  isSaved,
  backLabel = 'Back to camera',
  onBack,
  onOpenSettings,
  onSaveScan,
  onRetry,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('Result copied to share sheet');
  const [imageFailed, setImageFailed] = useState(false);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setSelectedId(null);
    setImageFailed(false);
  }, [result.imageUrl]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const visibleObjects = useMemo(() => {
    return result.objects.filter((obj) => obj.confidence >= settings.minConfidence);
  }, [result.objects, settings.minConfidence]);

  const handleToggleBox = (id: string) => {
    setSelectedId((prev) => (prev === id ? null : id));
  };

  const triggerToast = (message: string) => {
    setToastMessage(message);
    setShowToast(true);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setShowToast(false);
      toastTimerRef.current = null;
    }, 2400);
  };

  const handleSaveClick = () => {
    if (!onSaveScan || isSaved) return;
    onSaveScan();
    triggerToast('Saved to scan history');
  };

  const handleShare = async () => {
    const lines = visibleObjects.map((obj) => {
      const meta = [
        obj.category,
        settings.showConfidence ? `${obj.confidence.toFixed(1)}%` : undefined,
      ]
        .filter(Boolean)
        .join(' · ');
      const header = meta ? `- ${obj.label} (${meta})` : `- ${obj.label}`;
      return obj.description ? `${header}: ${obj.description}` : header;
    });
    const summaryText =
      lines.length > 0
        ? `Optic Detection Results (${lines.length} found):\n${lines.join('\n')}`
        : 'Optic Detection Results: No objects matched the current threshold.';

    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Optic Detection Results',
          text: summaryText,
        });
        triggerToast('Result copied to share sheet');
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
      }
    }

    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(summaryText);
      }
      triggerToast('Result copied to share sheet');
    } catch {
      triggerToast('Result ready to share');
    }
  };

  const countLabel = isAnalyzing ? 'Scanning...' : `${visibleObjects.length} found`;

  return (
    <div className="min-h-[100dvh] w-full max-w-md mx-auto flex flex-col justify-between bg-light-surface dark:bg-dark-surface px-page-margin py-gutter-lg gap-gutter-lg animate-surface-in">
      {/* Contextual Header */}
      <header className="flex items-center justify-between gap-gutter-md">
        <button
          type="button"
          onClick={onBack}
          aria-label={backLabel}
          className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant transition-colors duration-state-change ease-state-change hover:bg-light-surface-container dark:hover:bg-dark-surface-container-highest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer shrink-0"
        >
          <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
            arrow_back
          </span>
        </button>

        <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
          Results
        </h1>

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
      </header>

      <main className="flex-1 flex flex-col gap-gutter-lg">
        {/* Image Thumbnail with Colored Bounding-Box Overlays */}
        <section aria-label="Analyzed image with bounding boxes">
          <div className="relative w-full aspect-[4/3] rounded-lg overflow-hidden bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant">
            {imageFailed ? (
              <div className="w-full h-full flex flex-col items-center justify-center gap-gutter-sm bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <span className="material-symbols-outlined text-[36px]" aria-hidden="true">
                  image
                </span>
                <span className="font-body text-body-md">Image preview unavailable</span>
              </div>
            ) : (
              <img
                src={result.imageUrl}
                alt={result.imageAlt}
                referrerPolicy="no-referrer"
                onError={() => setImageFailed(true)}
                className="w-full h-full object-cover"
              />
            )}

            {isAnalyzing && (
              <div className="absolute inset-0 bg-dark-scrim/45 backdrop-blur-[2px] flex flex-col items-center justify-center gap-gutter-sm text-dark-on-surface">
                <span className="w-8 h-8 rounded-full border-2 border-dark-on-surface/30 border-t-dark-on-surface animate-spin" />
                <span className="font-label text-label-md">Detecting objects...</span>
              </div>
            )}

            {!isAnalyzing &&
              visibleObjects.map((obj) => {
                const palette = BOX_COLOR_CLASSES[obj.color];
                const isSelected = selectedId === obj.id;
                const isDimmed = selectedId !== null && !isSelected;
                const alignRight =
                  obj.labelAlign === 'right' || obj.box.left + obj.box.width > 88;
                const placeLabelInside = obj.box.top < 10;

                return (
                  <button
                    key={obj.id}
                    type="button"
                    aria-label={`${obj.label}${settings.showConfidence ? `, ${obj.confidence.toFixed(1)}%` : ''}`}
                    onClick={() => handleToggleBox(obj.id)}
                    style={{
                      left: `${obj.box.left}%`,
                      top: `${obj.box.top}%`,
                      width: `${obj.box.width}%`,
                      height: `${obj.box.height}%`,
                    }}
                    className={`absolute rounded border-2 ${palette.border} ${palette.bg} transition-opacity duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-on-primary cursor-pointer ${
                      isDimmed ? 'opacity-25' : 'opacity-100'
                    }`}
                  >
                    {settings.showBoxLabels && (
                      <span
                        className={`pointer-events-none absolute ${
                          placeLabelInside ? 'top-0.5' : '-top-5'
                        } ${alignRight ? 'right-0' : 'left-0'} px-gutter-xs py-0.5 rounded-sm ${
                          palette.badge
                        } font-label text-label-sm whitespace-nowrap`}
                      >
                        {obj.label}
                      </span>
                    )}
                  </button>
                );
              })}
          </div>
        </section>

        {/* Detected Objects List */}
        <section className="flex flex-col gap-gutter-sm" aria-label="Detected objects">
          <div className="flex items-center justify-between gap-gutter-sm px-gutter-xs">
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Detected Objects
            </h2>
            <div className="flex items-center gap-gutter-md">
              <span className="font-mono text-mono-sm tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap">
                {countLabel}
              </span>
              {!isAnalyzing && !result.error && result.objects.length > 0 && onSaveScan && (
                <button
                  type="button"
                  onClick={handleSaveClick}
                  disabled={isSaved}
                  className={`font-label text-label-sm whitespace-nowrap transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded ${
                    isSaved
                      ? 'text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-default'
                      : 'text-light-primary dark:text-dark-primary hover:underline cursor-pointer'
                  }`}
                >
                  {isSaved ? 'Saved' : 'Save scan'}
                </button>
              )}
            </div>
          </div>

          {isAnalyzing ? (
            <div className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant overflow-hidden">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="px-gutter-lg py-gutter-md flex flex-col gap-gutter-xs animate-pulse"
                >
                  <div className="flex items-center justify-between gap-gutter-md">
                    <div className="flex items-center gap-gutter-md">
                      <span className="w-3 h-3 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high" />
                      <span className="h-4 w-28 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high" />
                    </div>
                    <span className="h-4 w-12 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high" />
                  </div>
                  <span className="h-3 w-3/4 ml-7 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high" />
                </div>
              ))}
            </div>
          ) : result.error ? (
            <div className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-gutter-lg py-gutter-lg flex flex-col gap-gutter-sm">
              <div className="flex items-start gap-gutter-sm text-light-error dark:text-dark-error">
                <span
                  className="material-symbols-outlined text-headline-md shrink-0"
                  aria-hidden="true"
                >
                  error
                </span>
                <p className="font-body text-body-md">{result.error}</p>
              </div>
              <div className="flex items-center gap-gutter-lg">
                {onRetry && (
                  <button
                    type="button"
                    onClick={onRetry}
                    className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
                  >
                    Retry
                  </button>
                )}
                <button
                  type="button"
                  onClick={onBack}
                  className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:underline cursor-pointer"
                >
                  {backLabel}
                </button>
              </div>
            </div>
          ) : visibleObjects.length === 0 ? (
            <div className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-gutter-lg py-gutter-xl flex flex-col items-center text-center gap-gutter-sm">
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                No objects meet the {settings.minConfidence}% minimum confidence threshold.
              </p>
              <button
                type="button"
                onClick={onOpenSettings}
                className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
              >
                Adjust threshold in Settings
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant overflow-hidden">
              {visibleObjects.map((obj) => {
                const palette = BOX_COLOR_CLASSES[obj.color];
                const isSelected = selectedId === obj.id;
                const isDimmed = selectedId !== null && !isSelected;

                return (
                  <li key={obj.id}>
                    <button
                      type="button"
                      onClick={() => handleToggleBox(obj.id)}
                      aria-pressed={isSelected}
                      className={`w-full min-h-[56px] px-gutter-lg py-gutter-md flex flex-col gap-gutter-xs text-left transition-colors duration-state-change hover:bg-light-surface-container dark:hover:bg-dark-surface-container focus-visible:outline-none focus-visible:bg-light-surface-container dark:focus-visible:bg-dark-surface-container cursor-pointer ${
                        isSelected
                          ? 'bg-light-surface-container dark:bg-dark-surface-container'
                          : ''
                      } ${isDimmed ? 'opacity-60' : 'opacity-100'}`}
                    >
                      <div className="w-full flex items-center justify-between gap-gutter-md">
                        <div className="flex items-center gap-gutter-md min-w-0">
                          <span
                            className={`w-3 h-3 rounded-full ${palette.dot} shrink-0`}
                            aria-hidden="true"
                          />
                          <div className="flex items-baseline gap-gutter-xs min-w-0 flex-wrap">
                            <span className="font-body text-body-lg text-light-on-surface dark:text-dark-on-surface truncate">
                              {obj.label}
                            </span>
                            {obj.category && (
                              <>
                                <span
                                  aria-hidden="true"
                                  className="text-light-on-surface-variant/60 dark:text-dark-on-surface-variant/60 font-body text-body-md"
                                >
                                  ·
                                </span>
                                <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap">
                                  {obj.category}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                        {settings.showConfidence && (
                          <span className="font-mono text-mono-md tabular-nums text-light-primary dark:text-dark-primary shrink-0">
                            {obj.confidence.toFixed(1)}%
                          </span>
                        )}
                      </div>

                      {obj.description && (
                        <p className="pl-6 font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant leading-snug">
                          {obj.description}
                        </p>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </main>

      {/* Share / Save Confirmation Toast */}
      {showToast && (
        <div
          role="status"
          className="px-gutter-lg py-gutter-md rounded-md bg-light-inverse-surface dark:bg-dark-inverse-surface text-light-inverse-on-surface dark:text-dark-inverse-on-surface flex items-center justify-between gap-gutter-md animate-surface-in"
        >
          <span className="font-body text-body-md">{toastMessage}</span>
          <span className="material-symbols-outlined text-headline-md shrink-0" aria-hidden="true">
            check_circle
          </span>
        </div>
      )}

      {/* Bottom Share Action */}
      <footer className="pb-gutter-sm">
        <button
          type="button"
          onClick={handleShare}
          disabled={isAnalyzing}
          className="inline-flex items-center justify-center gap-gutter-sm w-full py-gutter-lg px-gutter-xl rounded-md bg-light-primary-container text-light-on-primary-container font-label text-label-lg transition-all duration-state-change ease-state-change hover:bg-light-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 active:scale-95 disabled:opacity-60 cursor-pointer whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
            ios_share
          </span>
          <span>Share Result</span>
        </button>
      </footer>
    </div>
  );
};
