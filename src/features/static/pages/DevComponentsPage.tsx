import React, { useState } from 'react';
import { InfoTicker } from '@/shared/components/InfoTicker';
import { PageHeader } from '@/shared/components/PageHeader';
import { CaseTracker } from '@/shared/components/CaseTracker';
import { ProgressBar, RiskGauge, Stepper } from '@/shared/components/DataFlow';
import {
  Alert,
  Badge,
  BrandLogo,
  Button,
  Card,
  Checkbox,
  Input,
  PasswordInput,
  RiskBadge,
  SegmentedControl,
  StatusBadge,
  ThemeToggle,
  Toggle,
} from '@/shared/components/ui';
import { LOGIN_TICKER_MESSAGES } from '@/features/auth/tickerMessages';

export const DevComponentsPage: React.FC = () => {
  const [toggleVal, setToggleVal] = useState(true);
  const [segVal, setSegVal] = useState<'a' | 'b'>('a');

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-8 space-y-8 bg-bg-primary text-text-primary min-h-screen">
      <div className="flex items-center justify-between">
        <BrandLogo size="md" showTagline />
        <ThemeToggle showLabel />
      </div>

      <PageHeader
        title="HACKSPRINT Design System & Components"
        subtitle="Dev-only styleguide showcasing UI primitives in Light and Dark themes."
      />

      <Card padding="lg" className="space-y-4">
        <h2 className="text-lg font-bold">Buttons & Badges</h2>
        <div className="flex flex-wrap gap-3">
          <Button variant="primary">Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button variant="primary" loading>Loading</Button>
        </div>
        <div className="flex flex-wrap gap-2">
          <StatusBadge status="submitted" />
          <StatusBadge status="in_progress" />
          <StatusBadge status="info_required" />
          <StatusBadge status="resolved" />
          <RiskBadge level="low" score={12} />
          <RiskBadge level="medium" score={50} />
          <RiskBadge level="high" score={85} />
          <Badge tone="brand">Brand</Badge>
        </div>
      </Card>

      <Card padding="lg" className="space-y-4">
        <h2 className="text-lg font-bold">Form Controls</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input label="Standard Input" placeholder="Type here..." helperText="Helper text" />
          <PasswordInput label="Password Input" placeholder="Secret..." />
        </div>
        <div className="flex flex-wrap items-center gap-6">
          <Checkbox label="Checkbox option" defaultChecked />
          <Toggle label="Toggle switch" checked={toggleVal} onChange={setToggleVal} />
          <SegmentedControl
            ariaLabel="Demo segmented"
            value={segVal}
            onChange={setSegVal}
            options={[
              { value: 'a', label: 'Option A' },
              { value: 'b', label: 'Option B' },
            ]}
          />
        </div>
      </Card>

      <Card padding="lg" className="space-y-6">
        <h2 className="text-lg font-bold">Trackers, Gauges & Ticker</h2>
        <Stepper
          steps={[
            { id: '1', label: 'Enrollment' },
            { id: '2', label: 'Details' },
            { id: '3', label: 'Evidence' },
            { id: '4', label: 'Submit' },
          ]}
          currentStepIndex={1}
        />
        <CaseTracker status="in_progress" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-center">
          <RiskGauge score={78} level="high" />
          <ProgressBar value={65} label="Upload progress" />
        </div>
        <InfoTicker messages={LOGIN_TICKER_MESSAGES.slice(0, 3)} />
        <Alert tone="info" title="Alert Banner">
          Semantic alert with accessible contrast in both themes.
        </Alert>
      </Card>
    </div>
  );
};

