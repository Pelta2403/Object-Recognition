import React, { useState } from 'react';
import { SavedScan } from '../types';
import { formatScanTimestamp } from '../utils/historyStorage';

interface HistoryScreenProps {
  scans: SavedScan[];
  onSelectScan: (scan: SavedScan) => void;
  onDeleteScan: (id: string) => void;
  onClearAll: () => void;
  onBack: () => void;
}

export const HistoryScreen: React.FC<HistoryScreenProps> = ({
  scans,
  onSelectScan,
  onDeleteScan,
  onClearAll,
  onBack,
}) => {
  const [confirmClear, setConfirmClear] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const handleClearClick = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    onClearAll();
    setConfirmClear(false);
  };

  return (
    <div className="min-h-[100dvh] w-full max-w-md mx-auto flex flex-col bg-light-surface dark:bg-dark-surface px-page-margin py-gutter-lg gap-gutter-lg animate-surface-in">
      {/* Contextual Header */}
      <header className="flex items-center justify-between gap-gutter-md">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to camera"
          className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant transition-colors duration-state-change ease-state-change hover:bg-light-surface-container dark:hover:bg-dark-surface-container-highest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer shrink-0"
        >
          <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
            arrow_back
          </span>
        </button>

        <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
          History
        </h1>

        {scans.length > 0 ? (
          <button
            type="button"
            onClick={handleClearClick}
            aria-label={confirmClear ? 'Confirm clear history' : 'Clear all history'}
            className="inline-flex items-center justify-center min-h-[44px] px-gutter-sm font-label text-label-sm text-light-error dark:text-dark-error hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded cursor-pointer whitespace-nowrap shrink-0"
          >
            {confirmClear ? 'Confirm' : 'Clear'}
          </button>
        ) : (
          <div className="w-11 h-11 shrink-0" aria-hidden="true" />
        )}
      </header>

      <main className="flex-1 flex flex-col gap-gutter-md">
        {scans.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center gap-gutter-md px-gutter-lg py-section">
            <span
              className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant"
              aria-hidden="true"
            >
              <span className="material-symbols-outlined text-[28px]">history</span>
            </span>
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                No saved scans yet
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-xs">
                Captured and uploaded scans are saved automatically in your browser so you can
                revisit bounding boxes and descriptions anytime.
              </p>
            </div>
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center justify-center gap-gutter-sm py-gutter-md px-gutter-xl rounded-full bg-light-primary-container text-light-on-primary-container font-label text-label-md transition-colors duration-state-change ease-state-change hover:bg-light-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer whitespace-nowrap"
            >
              Open Camera
            </button>
          </div>
        ) : (
          <section className="flex flex-col gap-gutter-sm" aria-label="Saved scans">
            <div className="flex items-center justify-between px-gutter-xs">
              <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Saved Scans
              </h2>
              <span className="font-mono text-mono-sm tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {scans.length} saved
              </span>
            </div>

            {confirmClear && (
              <div className="px-gutter-lg py-gutter-md rounded-lg bg-light-error-container/60 dark:bg-dark-error-container/40 text-light-on-error-container dark:text-dark-on-error-container flex items-center justify-between gap-gutter-md">
                <span className="font-body text-body-md">Tap Confirm to delete all saved scans.</span>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="font-label text-label-sm underline cursor-pointer whitespace-nowrap shrink-0"
                >
                  Cancel
                </button>
              </div>
            )}

            <ul className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant overflow-hidden">
              {scans.map((scan) => {
                const imgFailed = failedImages[scan.id];
                return (
                  <li key={scan.id} className="flex items-center gap-gutter-xs pr-gutter-sm">
                    <button
                      type="button"
                      onClick={() => onSelectScan(scan)}
                      className="flex-1 min-w-0 px-gutter-md py-gutter-md flex items-center gap-gutter-md text-left transition-colors duration-state-change hover:bg-light-surface-container dark:hover:bg-dark-surface-container focus-visible:outline-none focus-visible:bg-light-surface-container dark:focus-visible:bg-dark-surface-container cursor-pointer"
                    >
                      <div className="w-16 h-12 rounded-md overflow-hidden bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant shrink-0 flex items-center justify-center">
                        {imgFailed ? (
                          <span
                            className="material-symbols-outlined text-[20px] text-light-on-surface-variant dark:text-dark-on-surface-variant"
                            aria-hidden="true"
                          >
                            image
                          </span>
                        ) : (
                          <img
                            src={scan.thumbnailUrl}
                            alt={scan.imageAlt}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedImages((prev) => ({ ...prev, [scan.id]: true }))
                            }
                            className="w-full h-full object-cover"
                          />
                        )}
                      </div>

                      <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                        <span className="font-body text-body-lg text-light-on-surface dark:text-dark-on-surface truncate">
                          {scan.title}
                        </span>
                        <div className="flex items-center gap-gutter-xs text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-sm">
                          <span className="tabular-nums whitespace-nowrap">
                            {scan.objects.length} {scan.objects.length === 1 ? 'object' : 'objects'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{formatScanTimestamp(scan.timestamp)}</span>
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteScan(scan.id)}
                      aria-label={`Delete scan ${scan.title}`}
                      title="Delete scan"
                      className="inline-flex items-center justify-center w-11 h-11 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error dark:hover:text-dark-error hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer shrink-0"
                    >
                      <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                        delete
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </main>
    </div>
  );
};
