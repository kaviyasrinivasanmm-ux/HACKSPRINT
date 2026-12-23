import React from 'react';
import { RotateCcw } from 'lucide-react';
import { resetAllDemoData } from '@/services';
import { PageHeader } from '@/shared/components/PageHeader';
import { Button, Card, SegmentedControl, Select, Toggle } from '@/shared/components/ui';
import { APP_CONFIG } from '@/shared/constants/config';
import {
  type GraphLayoutMode,
  useOfficerSettingsStore,
} from '@/store/officerSettingsStore';
import { type TextSizeMode, type ThemeMode, useThemeStore } from '@/store/themeStore';
import { useUiStore } from '@/store/uiStore';

export const OfficerSettingsPage: React.FC = () => {
  const addToast = useUiStore((s) => s.addToast);
  const { theme, setTheme, textSize, setTextSize, reducedMotion, setReducedMotion } =
    useThemeStore();
  const {
    aiConfidenceThreshold,
    defaultGraphLayout,
    autoRunAnalysisOnOpen,
    maskSensitiveFieldsByDefault,
    inactivityLockMinutes,
    updateSettings,
  } = useOfficerSettingsStore();

  const notifySaved = () => addToast({ tone: 'success', message: 'Settings saved.' });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Investigator Settings"
        subtitle="Configure appearance, security lock, AI display thresholds, and graph defaults."
        backTo="/officer/dashboard"
      />

      <Card padding="lg" className="space-y-4">
        <h2 className="text-lg font-semibold text-text-primary">Appearance</h2>
        <SegmentedControl<ThemeMode>
          ariaLabel="Color theme"
          value={theme}
          onChange={(t) => {
            setTheme(t);
            notifySaved();
          }}
          options={[
            { value: 'system', label: 'System' },
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
          ]}
        />
        <SegmentedControl<TextSizeMode>
          ariaLabel="Text size"
          value={textSize}
          onChange={(s) => {
            setTextSize(s);
            notifySaved();
          }}
          options={[
            { value: 'normal', label: 'Normal' },
            { value: 'large', label: 'Large' },
          ]}
        />
        <Toggle
          label="Reduce motion"
          checked={reducedMotion}
          onChange={(v) => {
            setReducedMotion(v);
            notifySaved();
          }}
        />
      </Card>

      <Card padding="lg" className="space-y-4">
        <h2 className="text-lg font-semibold text-text-primary">AI & Graph Preferences</h2>
        <label className="block text-sm font-medium text-text-secondary">
          Minimum AI confidence threshold: {aiConfidenceThreshold}%
          <input
            type="range"
            min={30}
            max={95}
            step={5}
            value={aiConfidenceThreshold}
            onChange={(e) => updateSettings({ aiConfidenceThreshold: Number(e.target.value) })}
            className="mt-2 block w-full max-w-sm"
          />
        </label>

        <div className="max-w-xs">
          <Select
            label="Default Evidence Graph layout"
            value={defaultGraphLayout}
            onChange={(e) => {
              updateSettings({ defaultGraphLayout: e.target.value as GraphLayoutMode });
              notifySaved();
            }}
            options={[
              { value: 'force', label: 'Cluster layout' },
              { value: 'hierarchical', label: 'Grid / Hierarchy' },
              { value: 'radial', label: 'Radial layout' },
            ]}
          />
        </div>

        <Toggle
          label="Auto-run AI analysis on case open"
          description="Off by default to keep case opening fast."
          checked={autoRunAnalysisOnOpen}
          onChange={(v) => {
            updateSettings({ autoRunAnalysisOnOpen: v });
            notifySaved();
          }}
        />
      </Card>

      <Card padding="lg" className="space-y-4">
        <h2 className="text-lg font-semibold text-text-primary">Security & Privacy</h2>
        <Toggle
          label="Mask sensitive fields by default"
          description="Partially hides citizen phone/email until you click Reveal (logged)."
          checked={maskSensitiveFieldsByDefault}
          onChange={(v) => {
            updateSettings({ maskSensitiveFieldsByDefault: v });
            notifySaved();
          }}
        />

        <div className="max-w-xs">
          <Select
            label="Inactivity lock timeout"
            value={String(inactivityLockMinutes)}
            onChange={(e) => {
              updateSettings({ inactivityLockMinutes: Number(e.target.value) });
              notifySaved();
            }}
            options={[
              { value: '5', label: '5 minutes' },
              { value: '10', label: '10 minutes (Default)' },
              { value: '15', label: '15 minutes' },
            ]}
          />
        </div>

        {APP_CONFIG.enableDevTools && (
          <div className="pt-2 border-t border-border">
            <Button
              variant="secondary"
              leftIcon={<RotateCcw className="h-4 w-4" />}
              onClick={() => {
                resetAllDemoData();
                addToast({ tone: 'success', message: 'Demo data reset for both portals.' });
              }}
            >
              Reset demo data
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
};
