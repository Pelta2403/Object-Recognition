import React, { useState } from 'react';
import { OpticSettings } from '../types';

interface SettingsScreenProps {
  isDark: boolean;
  settings: OpticSettings;
  historyCount: number;
  onToggleDark: () => void;
  onUpdateSettings: (partial: Partial<OpticSettings>) => void;
  onOpenHistory: () => void;
  onClearHistory: () => void;
  onBack: () => void;
}

interface SwitchControlProps {
  checked: boolean;
  onToggle: () => void;
  describedBy?: string;
  label?: string;
}

const SwitchControl: React.FC<SwitchControlProps> = ({
  checked,
  onToggle,
  describedBy,
  label,
}) => {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-describedby={describedBy}
      aria-label={label}
      onClick={onToggle}
      className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full p-gutter-xs transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
        checked
          ? 'bg-accent'
          : 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest border border-light-outline-variant dark:border-dark-outline-variant'
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-5 w-5 rounded-full transition-transform duration-state-change ease-state-change ${
          checked
            ? 'translate-x-5 bg-light-on-primary'
            : 'translate-x-0 bg-light-surface-container-lowest'
        }`}
      />
    </button>
  );
};

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  isDark,
  settings,
  historyCount,
  onToggleDark,
  onUpdateSettings,
  onOpenHistory,
  onClearHistory,
  onBack,
}) => {
  const [thresholdExpanded, setThresholdExpanded] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const handleClearClick = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    onClearHistory();
    setConfirmClear(false);
  };

  return (
    <div className="min-h-[100dvh] w-full max-w-md mx-auto flex flex-col bg-light-surface dark:bg-dark-surface px-page-margin py-gutter-lg gap-gutter-xl animate-surface-in">
      {/* Contextual Header */}
      <header className="flex items-center justify-between gap-gutter-md">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant transition-colors duration-state-change ease-state-change hover:bg-light-surface-container dark:hover:bg-dark-surface-container-highest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer shrink-0"
        >
          <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
            arrow_back
          </span>
        </button>

        <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
          Settings
        </h1>

        <div className="w-11 h-11 shrink-0" aria-hidden="true" />
      </header>

      <main className="flex flex-col gap-gutter-xl">
        {/* Appearance Section */}
        <section className="flex flex-col gap-gutter-sm" aria-labelledby="appearance-heading">
          <h2
            id="appearance-heading"
            className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant px-gutter-xs"
          >
            Appearance
          </h2>

          {/* Dark / Light Mode Toggle */}
          <div className="flex items-center justify-between gap-gutter-lg px-gutter-lg py-gutter-md rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Dark Mode
              </span>
              <span
                id="dark-mode-desc"
                className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                Switch between light and dark interface themes.
              </span>
            </div>
            <SwitchControl
              checked={isDark}
              onToggle={onToggleDark}
              describedBy="dark-mode-desc"
              label="Dark Mode"
            />
          </div>
        </section>

        {/* Recognition Section */}
        <section className="flex flex-col gap-gutter-sm" aria-labelledby="recognition-heading">
          <h2
            id="recognition-heading"
            className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant px-gutter-xs"
          >
            Recognition
          </h2>

          <div className="flex flex-col divide-y divide-light-outline-variant dark:divide-dark-outline-variant rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant overflow-hidden">
            <div className="flex items-center justify-between gap-gutter-lg px-gutter-lg py-gutter-md min-h-[52px]">
              <span className="font-body text-body-lg text-light-on-surface dark:text-dark-on-surface">
                Bounding Box Labels
              </span>
              <SwitchControl
                checked={settings.showBoxLabels}
                onToggle={() => onUpdateSettings({ showBoxLabels: !settings.showBoxLabels })}
                label="Bounding Box Labels"
              />
            </div>

            <div className="flex items-center justify-between gap-gutter-lg px-gutter-lg py-gutter-md min-h-[52px]">
              <span className="font-body text-body-lg text-light-on-surface dark:text-dark-on-surface">
                Confidence Percentages
              </span>
              <SwitchControl
                checked={settings.showConfidence}
                onToggle={() => onUpdateSettings({ showConfidence: !settings.showConfidence })}
                label="Confidence Percentages"
              />
            </div>

            <div className="flex flex-col">
              <button
                type="button"
                onClick={() => setThresholdExpanded((prev) => !prev)}
                aria-expanded={thresholdExpanded}
                className="w-full min-h-[52px] px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md text-left transition-colors duration-state-change hover:bg-light-surface-container dark:hover:bg-dark-surface-container focus-visible:outline-none focus-visible:bg-light-surface-container dark:focus-visible:bg-dark-surface-container cursor-pointer"
              >
                <span className="font-body text-body-lg text-light-on-surface dark:text-dark-on-surface">
                  Minimum Confidence
                </span>
                <span className="font-mono text-mono-md tabular-nums text-light-primary dark:text-dark-primary">
                  {settings.minConfidence}%
                </span>
              </button>

              {thresholdExpanded && (
                <div className="px-gutter-lg pb-gutter-md pt-gutter-xs flex flex-col gap-gutter-xs">
                  <input
                    type="range"
                    min={0}
                    max={99}
                    step={1}
                    value={settings.minConfidence}
                    aria-label="Minimum confidence percentage"
                    onChange={(e) =>
                      onUpdateSettings({ minConfidence: Number(e.target.value) })
                    }
                    className="w-full accent-accent cursor-pointer"
                  />
                  <div className="flex items-center justify-between font-mono text-mono-sm tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    <span>0%</span>
                    <span>50%</span>
                    <span>99%</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Storage Section */}
        <section className="flex flex-col gap-gutter-sm" aria-labelledby="storage-heading">
          <h2
            id="storage-heading"
            className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant px-gutter-xs"
          >
            Storage
          </h2>

          <div className="flex flex-col divide-y divide-light-outline-variant dark:divide-dark-outline-variant rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant overflow-hidden">
            <button
              type="button"
              onClick={onOpenHistory}
              className="w-full min-h-[52px] px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md text-left transition-colors duration-state-change hover:bg-light-surface-container dark:hover:bg-dark-surface-container focus-visible:outline-none focus-visible:bg-light-surface-container dark:focus-visible:bg-dark-surface-container cursor-pointer"
            >
              <span className="font-body text-body-lg text-light-on-surface dark:text-dark-on-surface">
                Saved Scans
              </span>
              <span className="font-mono text-mono-md tabular-nums text-light-primary dark:text-dark-primary">
                {historyCount}
              </span>
            </button>

            {historyCount > 0 && (
              <div className="min-h-[52px] px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md">
                <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {confirmClear
                    ? 'Remove all saved scans from this browser?'
                    : 'Stored locally in this browser.'}
                </span>
                <div className="flex items-center gap-gutter-md shrink-0">
                  {confirmClear && (
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:underline cursor-pointer whitespace-nowrap"
                    >
                      Cancel
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleClearClick}
                    className="font-label text-label-md text-light-error dark:text-dark-error hover:underline cursor-pointer whitespace-nowrap"
                  >
                    {confirmClear ? 'Confirm' : 'Clear History'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
};
