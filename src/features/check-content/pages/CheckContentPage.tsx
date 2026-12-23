import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Camera,
  ClipboardPaste,
  Image as ImageIcon,
  Link2,
  Loader2,
  Mail,
  MessageSquare,
  Shield,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { contentAnalysisService } from '@/services';
import { DEMO_CHECK_SAMPLES } from '@/services/mock/contentAnalysisMock';
import { PageHeader } from '@/shared/components/PageHeader';
import {
  Alert,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  RadioCard,
  RiskBadge,
  Textarea,
  Toggle,
} from '@/shared/components/ui';
import { APP_CONFIG, CHECK_IMAGE_LIMITS } from '@/shared/constants/config';
import type { ContentInputType } from '@/shared/types/models';
import { formatRelativeTime } from '@/shared/utils/formatters';
import { cn } from '@/shared/utils/cn';
import { useCheckHistoryStore } from '@/store/checkHistoryStore';
import { useUiStore } from '@/store/uiStore';

const INPUT_TYPES: {
  id: ContentInputType;
  label: string;
  desc: string;
  Icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'url', label: 'Website Link (URL)', desc: 'Check a suspicious link without opening it', Icon: Link2 },
  { id: 'image', label: 'Screenshot / Image', desc: 'Upload a screenshot of a message or ad', Icon: ImageIcon },
  { id: 'email', label: 'Email', desc: 'Paste an email body or upload .eml/.txt', Icon: Mail },
  { id: 'sms', label: 'SMS / WhatsApp', desc: 'Check a text or chat message', Icon: MessageSquare },
];

const ANALYSIS_STAGES = [
  'Reading content…',
  'Looking for known scam patterns…',
  'Calculating risk…',
];

export const CheckContentPage: React.FC = () => {
  const navigate = useNavigate();
  const addToast = useUiStore((s) => s.addToast);
  const {
    activeInputType,
    formDrafts,
    saveToHistoryEnabled,
    savedHistory,
    setActiveInputType,
    updateFormDrafts,
    setSaveToHistoryEnabled,
    recordResult,
  } = useCheckHistoryStore();

  const [validationError, setValidationError] = useState<string | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [stageIndex, setStageIndex] = useState(0);
  const cancelledRef = useRef(false);
  const imgInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const emlInputRef = useRef<HTMLInputElement>(null);

  const handlePasteUrl = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        updateFormDrafts({ url: text.trim() });
        setValidationError(null);
      }
    } catch {
      addToast({
        tone: 'info',
        message: 'Clipboard access unavailable. Please paste the link manually.',
      });
    }
  };

  const handleImageSelect = (file: File, target: 'image' | 'sms') => {
    const ext = '.' + (file.name.split('.').pop()?.toLowerCase() ?? '');
    if (
      !CHECK_IMAGE_LIMITS.acceptedExtensions.includes(ext as '.jpg' | '.jpeg' | '.png' | '.webp') ||
      !CHECK_IMAGE_LIMITS.acceptedMimeTypes.includes(file.type as 'image/jpeg' | 'image/png' | 'image/webp')
    ) {
      setValidationError('Please upload a JPG, PNG, or WEBP image.');
      return;
    }
    if (file.size > CHECK_IMAGE_LIMITS.maxFileSizeBytes) {
      setValidationError(`Image is too large. Maximum allowed is ${CHECK_IMAGE_LIMITS.maxFileSizeLabel}.`);
      return;
    }
    setValidationError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (target === 'image') {
        updateFormDrafts({ imageFileName: file.name, imageDataUrl: dataUrl });
      } else {
        updateFormDrafts({ smsImageName: file.name, smsImageDataUrl: dataUrl });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleEmailFileUpload = async (file: File) => {
    const ext = '.' + (file.name.split('.').pop()?.toLowerCase() ?? '');
    if (ext !== '.eml' && ext !== '.txt') {
      setValidationError('Please upload a .eml or .txt file.');
      return;
    }
    const text = await file.text();
    updateFormDrafts({ emailBody: text.slice(0, 8000) });
    setValidationError(null);
  };

  const fillExample = (kind: 'suspicious' | 'safe') => {
    setValidationError(null);
    const sample = DEMO_CHECK_SAMPLES[activeInputType][kind];
    if (activeInputType === 'url') {
      updateFormDrafts({ url: sample.url || '' });
    } else if (activeInputType === 'sms') {
      updateFormDrafts({
        smsChannel: sample.channel || 'sms',
        smsSender: sample.sender || '',
        smsBody: sample.text || '',
      });
    } else if (activeInputType === 'email') {
      updateFormDrafts({
        emailSender: sample.sender || '',
        emailSubject: sample.subject || '',
        emailBody: sample.text || '',
      });
    } else if (activeInputType === 'image') {
      updateFormDrafts({
        imageFileName: sample.fileName || 'sample-screenshot.png',
        imageDataUrl:
          'data:image/svg+xml;utf8,' +
          encodeURIComponent(
            `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="160"><rect width="100%" height="100%" fill="#1e293b"/><text x="20" y="75" fill="#f8fafc" font-size="14" font-family="sans-serif">${sample.fileName}</text></svg>`
          ),
      });
    }
  };

  const validateCurrent = (): boolean => {
    if (activeInputType === 'url') {
      const val = formDrafts.url.trim();
      if (!val) {
        setValidationError('Please paste a website URL to check.');
        return false;
      }
      if (!/^https?:\/\/[^\s]+\.[^\s]+/i.test(val) && !/^[a-z0-9.-]+\.[a-z]{2,}/i.test(val)) {
        setValidationError('Please enter a valid web address (e.g., https://example.com).');
        return false;
      }
    } else if (activeInputType === 'image') {
      if (!formDrafts.imageFileName) {
        setValidationError('Please upload a screenshot or image to analyze.');
        return false;
      }
    } else if (activeInputType === 'email') {
      if (!formDrafts.emailBody.trim()) {
        setValidationError('Please paste the email content or upload a .eml/.txt file.');
        return false;
      }
    } else if (activeInputType === 'sms') {
      if (!formDrafts.smsBody.trim() && !formDrafts.smsImageName) {
        setValidationError('Please paste the message text or upload a screenshot.');
        return false;
      }
    }
    setValidationError(null);
    return true;
  };

  const handleAnalyze = async () => {
    if (!validateCurrent()) return;
    setAnalysisError(null);
    setAnalyzing(true);
    setStageIndex(0);
    cancelledRef.current = false;

    const stageTimer1 = window.setTimeout(() => setStageIndex(1), 750);
    const stageTimer2 = window.setTimeout(() => setStageIndex(2), 1500);

    try {
      await new Promise((r) => window.setTimeout(r, 2200));
      if (cancelledRef.current) return;

      const result = await contentAnalysisService.analyze({
        inputType: activeInputType,
        url: activeInputType === 'url' ? formDrafts.url.trim() : undefined,
        fileName:
          activeInputType === 'image'
            ? formDrafts.imageFileName
            : activeInputType === 'sms'
            ? formDrafts.smsImageName || undefined
            : undefined,
        imageDataUrl:
          activeInputType === 'image'
            ? formDrafts.imageDataUrl
            : activeInputType === 'sms'
            ? formDrafts.smsImageDataUrl || undefined
            : undefined,
        sender:
          activeInputType === 'email'
            ? formDrafts.emailSender.trim()
            : activeInputType === 'sms'
            ? formDrafts.smsSender.trim()
            : undefined,
        subject: activeInputType === 'email' ? formDrafts.emailSubject.trim() : undefined,
        channel: activeInputType === 'sms' ? formDrafts.smsChannel : undefined,
        text:
          activeInputType === 'email'
            ? formDrafts.emailBody.trim()
            : activeInputType === 'sms'
            ? formDrafts.smsBody.trim()
            : undefined,
      });

      if (cancelledRef.current) return;
      recordResult(result);
      navigate(`/check/result/${result.id}`);
    } catch (err) {
      if (!cancelledRef.current) {
        setAnalysisError(
          err instanceof Error
            ? err.message
            : 'Unable to complete the check right now. Your entered content is still here.'
        );
      }
    } finally {
      window.clearTimeout(stageTimer1);
      window.clearTimeout(stageTimer2);
      setAnalyzing(false);
    }
  };

  const handleCancelAnalysis = () => {
    cancelledRef.current = true;
    setAnalyzing(false);
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Check suspicious content before you act"
        subtitle="Paste or upload something suspicious and we'll help you decide what to do."
        backTo="/home"
      />

      {/* Input Type Selector Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3" role="tablist" aria-label="Content type">
        {INPUT_TYPES.map(({ id, label, desc, Icon }) => {
          const active = activeInputType === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              disabled={analyzing}
              onClick={() => {
                setActiveInputType(id);
                setValidationError(null);
              }}
              className={cn(
                'flex flex-col items-start gap-2 rounded-card border p-4 text-left transition-all min-h-[44px]',
                active
                  ? 'border-brand-primary bg-brand-primary-soft/50 ring-1 ring-brand-primary'
                  : 'border-border bg-bg-surface hover:border-border-strong'
              )}
            >
              <div
                className={cn(
                  'flex h-9 w-9 items-center justify-center rounded-control',
                  active ? 'bg-brand-primary text-text-inverse' : 'bg-bg-muted text-text-secondary'
                )}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-semibold text-text-primary">{label}</p>
                <p className="mt-0.5 text-xs text-text-muted hidden sm:block">{desc}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Card: Analyzing State OR Input Form */}
      {analyzing ? (
        <Card padding="lg" elevated className="flex flex-col items-center justify-center py-12 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-brand-primary-soft text-brand-primary">
            <Loader2 className="h-7 w-7 animate-spin" aria-hidden="true" />
          </div>
          <h2 className="text-xl font-bold text-text-primary">Checking your content…</h2>
          <p aria-live="polite" className="mt-2 text-base font-medium text-brand-primary">
            {ANALYSIS_STAGES[stageIndex]}
          </p>
          <p className="mt-1 text-xs text-text-muted">
            We are scanning for common scam and phishing patterns.
          </p>
          <Button variant="outline" className="mt-6" onClick={handleCancelAnalysis}>
            Cancel
          </Button>
        </Card>
      ) : (
        <Card padding="lg" elevated className="flex flex-col gap-5">
          {analysisError && (
            <ErrorState
              title="Analysis interrupted"
              message={analysisError}
              onRetry={handleAnalyze}
            />
          )}

          {validationError && <Alert tone="danger">{validationError}</Alert>}

          {/* URL Form */}
          {activeInputType === 'url' && (
            <div className="flex flex-col gap-3">
              <div className="flex items-end gap-2">
                <Input
                  label="Suspicious web link (URL)"
                  placeholder="https://example.com/verify"
                  helperText="Don't open the link, just paste it here."
                  containerClassName="flex-1"
                  value={formDrafts.url}
                  onChange={(e) => updateFormDrafts({ url: e.target.value })}
                />
                <Button
                  variant="outline"
                  onClick={handlePasteUrl}
                  leftIcon={<ClipboardPaste className="h-4 w-4" />}
                  className="mb-[22px] shrink-0"
                >
                  <span className="hidden sm:inline">Paste</span>
                </Button>
              </div>
            </div>
          )}

          {/* Image Form */}
          {activeInputType === 'image' && (
            <div className="flex flex-col gap-4">
              {!formDrafts.imageFileName ? (
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const f = e.dataTransfer.files?.[0];
                    if (f) handleImageSelect(f, 'image');
                  }}
                  className="flex flex-col items-center justify-center rounded-card border-2 border-dashed border-border-strong bg-bg-muted/30 p-8 text-center"
                >
                  <ImageIcon className="mb-3 h-10 w-10 text-brand-primary" aria-hidden="true" />
                  <p className="text-sm font-semibold text-text-primary">
                    Upload a screenshot or photo
                  </p>
                  <p className="mt-1 text-xs text-text-muted">
                    JPG, PNG, or WEBP up to {CHECK_IMAGE_LIMITS.maxFileSizeLabel}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button variant="primary" size="sm" onClick={() => imgInputRef.current?.click()}>
                      Browse image
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="sm:hidden"
                      leftIcon={<Camera className="h-4 w-4" />}
                      onClick={() => cameraInputRef.current?.click()}
                    >
                      Take photo
                    </Button>
                  </div>
                  <input
                    ref={imgInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleImageSelect(f, 'image');
                    }}
                  />
                  <input
                    ref={cameraInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleImageSelect(f, 'image');
                    }}
                  />
                </div>
              ) : (
                <div className="flex items-center justify-between gap-4 rounded-card border border-border bg-bg-muted/40 p-4">
                  <div className="flex items-center gap-3 min-w-0">
                    {formDrafts.imageDataUrl && (
                      <img
                        src={formDrafts.imageDataUrl}
                        alt={formDrafts.imageFileName}
                        className="h-16 w-16 rounded-control object-cover border border-border"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-text-primary">
                        {formDrafts.imageFileName}
                      </p>
                      <p className="text-xs text-text-muted">Ready to analyze</p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => updateFormDrafts({ imageFileName: '', imageDataUrl: '' })}
                    leftIcon={<Trash2 className="h-4 w-4 text-semantic-danger" />}
                  >
                    Remove
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Email Form */}
          {activeInputType === 'email' && (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Sender email address (optional)"
                  placeholder="e.g., support@example.com"
                  value={formDrafts.emailSender}
                  onChange={(e) => updateFormDrafts({ emailSender: e.target.value })}
                />
                <Input
                  label="Email subject (optional)"
                  placeholder="e.g., Urgent account verification"
                  value={formDrafts.emailSubject}
                  onChange={(e) => updateFormDrafts({ emailSubject: e.target.value })}
                />
              </div>
              <Textarea
                label="Email message body"
                placeholder="Paste the email text here..."
                rows={5}
                value={formDrafts.emailBody}
                onChange={(e) => updateFormDrafts({ emailBody: e.target.value })}
              />
              <div className="flex items-center gap-3">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => emlInputRef.current?.click()}
                >
                  Upload .eml or .txt file (optional)
                </Button>
                <input
                  ref={emlInputRef}
                  type="file"
                  accept=".eml,.txt"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleEmailFileUpload(f);
                  }}
                />
              </div>
            </div>
          )}

          {/* SMS / WhatsApp Form */}
          {activeInputType === 'sms' && (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <RadioCard
                  name="sms-channel"
                  value="sms"
                  checked={formDrafts.smsChannel === 'sms'}
                  onChange={() => updateFormDrafts({ smsChannel: 'sms' })}
                  title="SMS Text Message"
                />
                <RadioCard
                  name="sms-channel"
                  value="whatsapp"
                  checked={formDrafts.smsChannel === 'whatsapp'}
                  onChange={() => updateFormDrafts({ smsChannel: 'whatsapp' })}
                  title="WhatsApp Message"
                />
              </div>
              <Input
                label="Sender phone number or name (optional)"
                placeholder="e.g., VM-KYCUPD or +9198..."
                value={formDrafts.smsSender}
                onChange={(e) => updateFormDrafts({ smsSender: e.target.value })}
              />
              <Textarea
                label="Message content"
                placeholder="Paste the SMS or WhatsApp message here..."
                rows={4}
                value={formDrafts.smsBody}
                onChange={(e) => updateFormDrafts({ smsBody: e.target.value })}
              />
            </div>
          )}

          {/* Privacy Note & History Opt-in */}
          <div className="rounded-card border border-border bg-bg-muted/40 p-4 flex flex-col gap-2">
            <div className="flex items-center gap-2 text-xs text-text-secondary">
              <Shield className="h-4 w-4 shrink-0 text-brand-accent" aria-hidden="true" />
              <span>We don't store your content unless you choose to report it as a case.</span>
            </div>
            <Toggle
              label="Save to my check history"
              description="Keep a local record of this check for easy reference later."
              checked={saveToHistoryEnabled}
              onChange={setSaveToHistoryEnabled}
            />
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            {APP_CONFIG.enableDevTools ? (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  leftIcon={<Sparkles className="h-3.5 w-3.5" />}
                  onClick={() => fillExample('suspicious')}
                >
                  Try suspicious example
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => fillExample('safe')}
                >
                  Try safe example
                </Button>
              </div>
            ) : (
              <div />
            )}

            <Button variant="primary" size="lg" onClick={handleAnalyze}>
              Analyze
            </Button>
          </div>
        </Card>
      )}

      {/* Recent Checks */}
      <section aria-label="Recent checks" className="mt-2">
        <h2 className="text-lg font-semibold text-text-primary mb-3">Recent checks</h2>
        {savedHistory.length === 0 ? (
          <EmptyState
            icon={<Shield className="h-6 w-6" />}
            title="No checks yet"
            message="Enable 'Save to my check history' above if you want to keep a list of your past checks."
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {savedHistory.slice(0, 6).map((item) => (
              <Card key={item.id} padding="sm" className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold uppercase text-text-muted">
                      {item.inputType}
                    </span>
                    <span className="text-xs text-text-muted">•</span>
                    <span className="text-xs text-text-muted">
                      {formatRelativeTime(item.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-sm font-medium text-text-primary">
                    {item.result.rawInputPreview}
                  </p>
                  <div className="mt-1.5">
                    <RiskBadge level={item.result.riskLevel} score={item.result.riskScore} />
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigate(`/check/result/${item.id}`)}
                >
                  View result
                </Button>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

