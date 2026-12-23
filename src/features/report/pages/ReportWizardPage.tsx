import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Loader2,
  Plus,
  Save,
  Shield,
  Trash2,
} from 'lucide-react';
import { complaintService } from '@/services';
import { ProgressBar, Stepper, type StepItem } from '@/shared/components/DataFlow';
import { FileDropzone, FileList } from '@/shared/components/FileUpload';
import { PageHeader } from '@/shared/components/PageHeader';
import {
  UnsavedChangesModal,
  useBeforeUnloadGuard,
} from '@/shared/components/UnsavedChangesModal';
import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  ConfirmDialog,
  DatePicker,
  ErrorState,
  Input,
  Modal,
  RadioCard,
  Select,
  Textarea,
  Toggle,
} from '@/shared/components/ui';
import { APP_CONFIG, EVIDENCE_LIMITS } from '@/shared/constants/config';
import { INCIDENT_TYPES } from '@/shared/constants/incidentTypes';
import type { Evidence, SuspectInfo } from '@/shared/types/models';
import { formatFileSize, formatRelativeTime } from '@/shared/utils/formatters';
import { computeFileSha256, validateEvidenceFile } from '@/shared/utils/validators';
import { cn } from '@/shared/utils/cn';
import { useAuthStore } from '@/store/authStore';
import { useNotificationStore } from '@/store/notificationStore';
import { useReportDraftStore } from '@/store/reportDraftStore';
import { useUiStore } from '@/store/uiStore';
import { step1Schema, step2Schema, step3Schema } from '../schemas';

const LazyFilePreviewModal = React.lazy(() =>
  import('@/shared/components/FileUpload').then((m) => ({
    default: m.FilePreviewModal,
  }))
);

const WIZARD_STEPS: StepItem[] = [
  { id: '1', label: 'Enrollment' },
  { id: '2', label: 'Incident Details' },
  { id: '3', label: 'Date & Victim' },
  { id: '4', label: 'Suspect Info' },
  { id: '5', label: 'Evidence' },
  { id: '6', label: 'Review & Submit' },
];

export const ReportWizardPage: React.FC = () => {
  const { step: stepParam } = useParams<{ step: string }>();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const addToast = useUiStore((s) => s.addToast);
  const fetchNotifications = useNotificationStore((s) => s.fetchNotifications);

  const {
    draft,
    isDirty,
    highestValidStep,
    lastSavedAt,
    returnToReviewStep,
    initFromUser,
    updateDraft,
    setStep,
    markStepValid,
    setReturnToReviewStep,
    saveDraftNow,
    clearDraft,
  } = useReportDraftStore();

  const currentStep = Math.max(1, Math.min(6, Number(stepParam) || 1));

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [incidentSearch, setIncidentSearch] = useState('');
  const [previewFile, setPreviewFile] = useState<Evidence | null>(null);
  const [duplicatePrompt, setDuplicatePrompt] = useState<{ file: File } | null>(null);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [unsavedModalOpen, setUnsavedModalOpen] = useState(false);
  const [declarationChecked, setDeclarationChecked] = useState(false);
  const [declarationError, setDeclarationError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitStage, setSubmitStage] = useState<'enrollment' | 'case_creation' | 'evidence_stored' | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [simulateFailure, setSimulateFailure] = useState(false);

  useBeforeUnloadGuard(isDirty);

  useEffect(() => {
    initFromUser(user);
  }, [initFromUser, user]);

  // Deep-link guard: prevent jumping ahead to unvalidated steps
  useEffect(() => {
    if (currentStep > highestValidStep) {
      navigate(`/report/new/${highestValidStep}`, { replace: true });
      return;
    }
    setStep(currentStep);
    setErrors({});
  }, [currentStep, highestValidStep, navigate, setStep]);

  // Auto-save every 10 seconds when dirty
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (useReportDraftStore.getState().isDirty) {
        saveDraftNow();
      }
    }, 10000);
    return () => window.clearInterval(interval);
  }, [saveDraftNow]);

  const selectedIncidentMeta = useMemo(
    () => INCIDENT_TYPES.find((t) => t.id === draft.incidentType),
    [draft.incidentType]
  );

  const filteredIncidentTypes = useMemo(() => {
    const q = incidentSearch.trim().toLowerCase();
    if (!q) return INCIDENT_TYPES;
    return INCIDENT_TYPES.filter(
      (t) =>
        t.label.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
    );
  }, [incidentSearch]);

  const validateCurrentStep = (): boolean => {
    setErrors({});
    if (currentStep === 1) {
      const parsed = step1Schema.safeParse(draft);
      if (!parsed.success) {
        const map: Record<string, string> = {};
        parsed.error.issues.forEach((i) => {
          const key = String(i.path[0] || 'form');
          if (!map[key]) map[key] = i.message;
        });
        setErrors(map);
        return false;
      }
    } else if (currentStep === 2) {
      const parsed = step2Schema.safeParse(draft);
      if (!parsed.success) {
        const map: Record<string, string> = {};
        parsed.error.issues.forEach((i) => {
          const key = String(i.path[0] || 'form');
          if (!map[key]) map[key] = i.message;
        });
        setErrors(map);
        return false;
      }
    } else if (currentStep === 3) {
      const parsed = step3Schema.safeParse(draft);
      if (!parsed.success) {
        const map: Record<string, string> = {};
        parsed.error.issues.forEach((i) => {
          const key = String(i.path[0] || 'form');
          if (!map[key]) map[key] = i.message;
        });
        setErrors(map);
        return false;
      }
    } else if (currentStep === 5) {
      const uploading = draft.evidence.some((e) => e.status === 'uploading');
      if (uploading) {
        addToast({ tone: 'info', message: 'Please wait for file uploads to finish.' });
        return false;
      }
    }
    return true;
  };

  const handleContinue = () => {
    if (!validateCurrentStep()) return;
    markStepValid(currentStep);
    saveDraftNow();
    if (returnToReviewStep && currentStep < 6) {
      setReturnToReviewStep(false);
      navigate('/report/new/6');
      return;
    }
    if (currentStep < 6) {
      navigate(`/report/new/${currentStep + 1}`);
    }
  };

  const handleBackStep = () => {
    if (currentStep > 1) {
      navigate(`/report/new/${currentStep - 1}`);
    } else if (isDirty) {
      setUnsavedModalOpen(true);
    } else {
      navigate('/report');
    }
  };

  const processSingleFile = async (file: File, allowDuplicate = false) => {
    const readyFiles = draft.evidence.filter((e) => e.status === 'ready');
    const totalBytes = readyFiles.reduce((acc, f) => acc + f.sizeBytes, 0);

    if (!allowDuplicate && draft.evidence.some((e) => e.fileName === file.name && e.sizeBytes === file.size)) {
      setDuplicatePrompt({ file });
      return;
    }

    const validation = validateEvidenceFile(file, readyFiles.length, totalBytes);
    const id = `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    if (!validation.valid) {
      const rejected: Evidence = {
        id,
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        sha256: '',
        evidenceType: 'Other',
        uploadedAt: new Date().toISOString(),
        status: 'rejected',
        errorReason: validation.error,
      };
      updateDraft({ evidence: [...draft.evidence, rejected] });
      return;
    }

    const previewUrl =
      file.type.startsWith('image/') || file.type === 'application/pdf'
        ? URL.createObjectURL(file)
        : undefined;

    const uploadingItem: Evidence = {
      id,
      fileName: file.name,
      mimeType: file.type || 'application/octet-stream',
      sizeBytes: file.size,
      sha256: '',
      evidenceType: file.type.startsWith('image/') ? 'Screenshot' : 'Other',
      uploadedAt: new Date().toISOString(),
      status: 'uploading',
      previewUrl,
    };

    updateDraft({ evidence: [...useReportDraftStore.getState().draft.evidence, uploadingItem] });

    const sha256 = await computeFileSha256(file);
    await new Promise((r) => window.setTimeout(r, 350));

    const currentList = useReportDraftStore.getState().draft.evidence;
    updateDraft({
      evidence: currentList.map((item) =>
        item.id === id ? { ...item, sha256, status: 'ready' } : item
      ),
    });
  };

  const handleFilesSelected = (fileList: FileList | File[]) => {
    Array.from(fileList).forEach((file) => {
      void processSingleFile(file);
    });
  };

  const handleRemoveEvidence = (id: string) => {
    const removed = draft.evidence.find((e) => e.id === id);
    updateDraft({
      evidence: draft.evidence.filter((e) => e.id !== id),
    });
    if (removed) {
      addToast({
        tone: 'info',
        message: `Removed ${removed.fileName}`,
        actionLabel: 'Undo',
        onAction: () => {
          updateDraft({
            evidence: [...useReportDraftStore.getState().draft.evidence, removed],
          });
        },
      });
    }
  };

  const updateSuspectList = (key: keyof Omit<SuspectInfo, 'otherDetails'>, nextArr: string[]) => {
    updateDraft({
      suspect: {
        ...draft.suspect,
        [key]: nextArr,
      },
    });
  };

  const handleSubmitComplaint = async () => {
    if (!declarationChecked) {
      setDeclarationError('Please confirm the declaration before submitting.');
      return;
    }
    setDeclarationError(null);
    setSubmitError(null);
    setSubmitting(true);
    setSubmitStage('enrollment');

    try {
      const createdCase = await complaintService.submit(draft, {
        simulateFailure,
        onStage: (stage) => setSubmitStage(stage),
      });
      clearDraft(user);
      void fetchNotifications();
      navigate(`/report/success/${createdCase.caseId}`, { replace: true });
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Failed to submit complaint. Your entered data is safe — please try again.'
      );
    } finally {
      setSubmitting(false);
      setSubmitStage(null);
    }
  };

  const completedSteps = new Set<number>();
  for (let i = 0; i < highestValidStep - 1; i++) {
    completedSteps.add(i);
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="File a Cybercrime Report"
        backLabel={currentStep > 1 ? `Step ${currentStep - 1}` : 'Back'}
        onBeforeBack={() => {
          handleBackStep();
          return false;
        }}
        actions={
          <div className="flex items-center gap-2">
            {lastSavedAt && (
              <span className="hidden sm:inline text-xs text-text-muted">
                Draft saved {formatRelativeTime(lastSavedAt)}
              </span>
            )}
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Save className="h-4 w-4" />}
              onClick={() => {
                saveDraftNow();
                addToast({ tone: 'success', message: 'Draft saved.' });
              }}
            >
              Save draft
            </Button>
          </div>
        }
      />

      <Stepper
        steps={WIZARD_STEPS}
        currentStepIndex={currentStep - 1}
        completedSteps={completedSteps}
        onStepClick={(idx) => {
          const target = idx + 1;
          if (target <= highestValidStep) {
            navigate(`/report/new/${target}`);
          }
        }}
      />

      {draft.prefilledFromCheckId && (
        <Alert tone="info">
          <span className="font-semibold text-brand-primary">Prefilled from your check:</span>{' '}
          We brought over the details from your content check. Feel free to review or edit any field.
        </Alert>
      )}

      {/* STEP 1: CASE ENROLLMENT */}
      {currentStep === 1 && (
        <Card padding="lg" elevated className="flex flex-col gap-5">
          <div>
            <h2 className="text-xl font-bold text-text-primary">Step 1: Case Enrollment</h2>
            <p className="mt-1 text-sm text-text-secondary">
              Confirm your contact details so officers can reach you with case updates.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Your full name"
              required
              value={draft.reporterName}
              onChange={(e) => updateDraft({ reporterName: e.target.value })}
              error={errors.reporterName}
            />
            <Input
              label="Mobile number"
              required
              value={draft.reporterMobile}
              onChange={(e) => updateDraft({ reporterMobile: e.target.value })}
              error={errors.reporterMobile}
            />
          </div>

          <Input
            label="Email address"
            type="email"
            required
            value={draft.reporterEmail}
            onChange={(e) => updateDraft({ reporterEmail: e.target.value })}
            error={errors.reporterEmail}
          />

          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium text-text-primary">Who are you reporting for?</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <RadioCard
                name="reportingFor"
                value="myself"
                checked={draft.reportingFor === 'myself'}
                onChange={() => updateDraft({ reportingFor: 'myself', victimRelationship: '' })}
                title="Myself"
                description="The incident happened directly to me."
              />
              <RadioCard
                name="reportingFor"
                value="someone_else"
                checked={draft.reportingFor === 'someone_else'}
                onChange={() => updateDraft({ reportingFor: 'someone_else' })}
                title="Someone else"
                description="I am helping a family member, friend, or minor report."
              />
            </div>
          </div>

          {draft.reportingFor === 'someone_else' && (
            <Input
              label="Your relationship to the victim"
              placeholder="e.g., Parent, Sibling, Colleague"
              required
              value={draft.victimRelationship || ''}
              onChange={(e) => updateDraft({ victimRelationship: e.target.value })}
              error={errors.victimRelationship}
            />
          )}

          <div className="rounded-card border border-border bg-bg-muted/40 p-4 flex flex-col gap-3">
            <Checkbox
              label="Allow investigating officers to contact me about this case"
              checked={draft.allowOfficerContact}
              onChange={(e) => updateDraft({ allowOfficerContact: e.target.checked })}
            />
            {draft.allowOfficerContact && (
              <Select
                label="Preferred contact method"
                value={draft.preferredContactMethod}
                onChange={(e) =>
                  updateDraft({
                    preferredContactMethod: e.target.value as 'phone' | 'email' | 'sms',
                  })
                }
                options={[
                  { value: 'phone', label: 'Phone Call' },
                  { value: 'email', label: 'Email' },
                  { value: 'sms', label: 'SMS / Text' },
                ]}
              />
            )}
          </div>
        </Card>
      )}

      {/* STEP 2: INCIDENT TYPE & DESCRIPTION */}
      {currentStep === 2 && (
        <Card padding="lg" elevated className="flex flex-col gap-5">
          <div>
            <h2 className="text-xl font-bold text-text-primary">
              Step 2: Incident Type & Description
            </h2>
            <p className="mt-1 text-sm text-text-secondary">
              Choose the category that best matches what happened, then describe it in your own words.
            </p>
          </div>

          <Input
            label="Search incident type"
            placeholder="Type to filter (e.g., UPI, phishing, hacking)..."
            value={incidentSearch}
            onChange={(e) => setIncidentSearch(e.target.value)}
          />

          {errors.incidentType && <Alert tone="danger">{errors.incidentType}</Alert>}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredIncidentTypes.map((type) => {
              const selected = draft.incidentType === type.id;
              return (
                <button
                  key={type.id}
                  type="button"
                  onClick={() =>
                    updateDraft({
                      incidentType: type.id,
                      incidentSubcategory: type.subcategories[0] || '',
                    })
                  }
                  className={cn(
                    'flex flex-col items-start rounded-card border p-3.5 text-left transition-all',
                    selected
                      ? 'border-brand-primary bg-brand-primary-soft/50 ring-1 ring-brand-primary'
                      : 'border-border bg-bg-surface hover:border-border-strong'
                  )}
                >
                  <span className="text-sm font-semibold text-text-primary">{type.label}</span>
                  <span className="mt-1 text-xs text-text-muted">{type.description}</span>
                </button>
              );
            })}
          </div>

          {selectedIncidentMeta?.isSensitive && selectedIncidentMeta.supportiveGuidance && (
            <Alert tone="info" title="You are safe here">
              {selectedIncidentMeta.supportiveGuidance}
            </Alert>
          )}

          {selectedIncidentMeta && (
            <Select
              label="Subcategory"
              value={draft.incidentSubcategory || ''}
              onChange={(e) => updateDraft({ incidentSubcategory: e.target.value })}
              options={selectedIncidentMeta.subcategories.map((s) => ({
                value: s,
                label: s,
              }))}
            />
          )}

          {draft.incidentType === 'other' && (
            <Input
              label="Please specify incident type"
              required
              value={draft.incidentOtherText || ''}
              onChange={(e) => updateDraft({ incidentOtherText: e.target.value })}
              error={errors.incidentOtherText}
            />
          )}

          <Input
            label="Short title (10–100 characters)"
            placeholder="e.g., Fake Bank KYC SMS & Unauthorized UPI Transfer"
            required
            value={draft.title}
            onChange={(e) => updateDraft({ title: e.target.value })}
            error={errors.title}
          />

          <Alert tone="warning">
            <strong>Security reminder:</strong> Never enter your passwords, PINs, CVVs, or OTPs in the description below.
          </Alert>

          <Textarea
            label="Detailed description (50–3000 characters)"
            placeholder="What happened? Who contacted you? How did they reach you? What did you lose?"
            helperText="Include dates, platform names, and sequence of events in plain words."
            showCount
            maxLength={3000}
            required
            rows={5}
            value={draft.description}
            onChange={(e) => updateDraft({ description: e.target.value })}
            error={errors.description}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label={
                selectedIncidentMeta?.isFinancial
                  ? 'Financial loss amount (INR)'
                  : 'Financial loss amount (optional)'
              }
              type="number"
              min={0}
              required={Boolean(selectedIncidentMeta?.isFinancial)}
              value={draft.financialLossAmount ?? ''}
              onChange={(e) =>
                updateDraft({
                  financialLossAmount: e.target.value === '' ? undefined : Number(e.target.value),
                })
              }
              error={errors.financialLossAmount}
            />
            <Input
              label="Platform / Website / App (optional)"
              placeholder="e.g., WhatsApp, PhonePe, Instagram"
              value={draft.platformOrApp || ''}
              onChange={(e) => updateDraft({ platformOrApp: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <Input
              label="Transaction / UTR ID (optional)"
              placeholder="e.g., UPI618923401122"
              value={draft.transactionId || ''}
              onChange={(e) => updateDraft({ transactionId: e.target.value })}
            />
            <Toggle
              label="Is the incident still ongoing?"
              description="Turn on if the suspect is still contacting or threatening you."
              checked={draft.isOngoing}
              onChange={(val) => updateDraft({ isOngoing: val })}
            />
          </div>
        </Card>
      )}

      {/* STEP 3: DATE, TIME & VICTIM INFO */}
      {currentStep === 3 && (
        <Card padding="lg" elevated className="flex flex-col gap-5">
          <div>
            <h2 className="text-xl font-bold text-text-primary">
              Step 3: Date, Time & Victim Information
            </h2>
            <p className="mt-1 text-sm text-text-secondary">
              Tell us when and where the incident happened.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <DatePicker
              label="Incident date"
              required
              max={new Date().toISOString().slice(0, 10)}
              value={draft.incidentDate}
              onChange={(e) => updateDraft({ incidentDate: e.target.value })}
              error={errors.incidentDate}
            />
            <div className="flex flex-col gap-1.5">
              <Input
                label="Incident time (optional)"
                type="time"
                disabled={draft.incidentTimeUnknown}
                value={draft.incidentTime || ''}
                onChange={(e) => updateDraft({ incidentTime: e.target.value })}
              />
              <Checkbox
                label="I'm not sure of the time"
                checked={draft.incidentTimeUnknown}
                onChange={(e) =>
                  updateDraft({
                    incidentTimeUnknown: e.target.checked,
                    incidentTime: e.target.checked ? '' : draft.incidentTime,
                  })
                }
              />
            </div>
            <DatePicker
              label="Date discovered"
              required
              max={new Date().toISOString().slice(0, 10)}
              value={draft.discoveryDate}
              onChange={(e) => updateDraft({ discoveryDate: e.target.value })}
              error={errors.discoveryDate}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Country"
              required
              value={draft.country}
              onChange={(e) => updateDraft({ country: e.target.value })}
              error={errors.country}
            />
            <Input
              label="State"
              required
              value={draft.state}
              onChange={(e) => updateDraft({ state: e.target.value })}
              error={errors.state}
            />
            <Input
              label="City"
              required
              value={draft.city}
              onChange={(e) => updateDraft({ city: e.target.value })}
              error={errors.city}
            />
          </div>

          <hr className="border-border" />

          <h3 className="text-base font-semibold text-text-primary">Victim Information</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Victim full name"
              required
              value={draft.victimName}
              onChange={(e) => updateDraft({ victimName: e.target.value })}
              error={errors.victimName}
            />
            <Select
              label="Age range"
              required
              value={draft.victimAgeRange}
              onChange={(e) => updateDraft({ victimAgeRange: e.target.value })}
              options={[
                { value: 'under-18', label: 'Under 18' },
                { value: '18-24', label: '18–24' },
                { value: '25-34', label: '25–34' },
                { value: '35-49', label: '35–49' },
                { value: '50-64', label: '50–64' },
                { value: '65+', label: '65+' },
              ]}
              error={errors.victimAgeRange}
            />
            <Input
              label="Victim phone or email"
              required
              value={draft.victimContact}
              onChange={(e) => updateDraft({ victimContact: e.target.value })}
              error={errors.victimContact}
            />
          </div>

          <Checkbox
            label="The victim is a minor (under 18 years old)"
            checked={draft.victimIsMinor}
            onChange={(e) => updateDraft({ victimIsMinor: e.target.checked })}
          />

          {draft.victimIsMinor && (
            <div className="space-y-3">
              <Alert tone="info" title="Extra care for minors">
                Reports involving minors are handled with heightened privacy. Please provide a parent or legal guardian contact.
              </Alert>
              <Input
                label="Parent / Guardian contact (phone or email)"
                required
                value={draft.guardianContact || ''}
                onChange={(e) => updateDraft({ guardianContact: e.target.value })}
                error={errors.guardianContact}
              />
            </div>
          )}
        </Card>
      )}

      {/* STEP 4: SUSPECT INFO */}
      {currentStep === 4 && (
        <Card padding="lg" elevated className="flex flex-col gap-5">
          <div>
            <h2 className="text-xl font-bold text-text-primary">
              Step 4: Suspect Information (Optional)
            </h2>
            <p className="mt-1 text-sm text-text-secondary">
              Share only what you know. It's okay to skip this step if you don't have suspect details.
            </p>
          </div>

          <Checkbox
            label="I don't know the suspect"
            checked={draft.suspectUnknown}
            onChange={(e) => updateDraft({ suspectUnknown: e.target.checked })}
          />

          {!draft.suspectUnknown && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {(
                [
                  { key: 'names', label: 'Suspect name or alias', placeholder: 'e.g., Rahul / Support Agent' },
                  { key: 'phones', label: 'Phone numbers', placeholder: 'e.g., +9198XXXXXXXX' },
                  { key: 'emails', label: 'Email addresses', placeholder: 'e.g., scammer@domain.top' },
                  { key: 'socialHandles', label: 'Social handles / profile URLs', placeholder: 'e.g., @fake_profile' },
                  { key: 'urls', label: 'Suspicious website URLs / domains', placeholder: 'e.g., http://fake-site.xyz' },
                  { key: 'bankOrUpiIds', label: 'Bank account / UPI IDs', placeholder: 'e.g., fraud@okaxis' },
                ] as const
              ).map(({ key, label, placeholder }) => {
                const list = draft.suspect[key];
                return (
                  <div key={key} className="rounded-card border border-border bg-bg-muted/30 p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-text-primary">{label}</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        leftIcon={<Plus className="h-3.5 w-3.5" />}
                        onClick={() => updateSuspectList(key, [...list, ''])}
                      >
                        Add
                      </Button>
                    </div>
                    {list.length === 0 && (
                      <p className="text-xs text-text-muted">None added yet.</p>
                    )}
                    {list.map((val, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={val}
                          placeholder={placeholder}
                          onChange={(e) => {
                            const copy = [...list];
                            copy[idx] = e.target.value;
                            updateSuspectList(key, copy);
                          }}
                          className="min-h-[40px] flex-1 rounded-control border border-border bg-bg-surface px-3 text-sm text-text-primary"
                        />
                        <button
                          type="button"
                          aria-label={`Remove ${label} ${idx + 1}`}
                          onClick={() => updateSuspectList(key, list.filter((_, i) => i !== idx))}
                          className="flex h-10 w-10 items-center justify-center rounded-control text-semantic-danger hover:bg-semantic-danger-bg"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                );
              })}

              <div className="md:col-span-2">
                <Textarea
                  label="Other suspect details (optional)"
                  placeholder="Any other helpful clues about how they contacted you..."
                  value={draft.suspect.otherDetails || ''}
                  onChange={(e) =>
                    updateDraft({
                      suspect: { ...draft.suspect, otherDetails: e.target.value },
                    })
                  }
                />
              </div>
            </div>
          )}
        </Card>
      )}

      {/* STEP 5: EVIDENCE UPLOAD */}
      {currentStep === 5 && (
        <Card padding="lg" elevated className="flex flex-col gap-5">
          <div>
            <h2 className="text-xl font-bold text-text-primary">Step 5: Evidence Upload</h2>
            <p className="mt-1 text-sm text-text-secondary">
              Evidence is optional, but strongly recommended. Every file receives a SHA-256 integrity fingerprint.
            </p>
          </div>

          <Alert tone="info" title="Evidence tips">
            Keep original screenshots without cropping or editing. Save full chat logs, transaction IDs, and web addresses.
          </Alert>

          <FileDropzone
            onFilesSelected={handleFilesSelected}
            hint={`JPG, PNG, WEBP, PDF, DOCX, TXT, MP3, WAV, MP4 • Max ${EVIDENCE_LIMITS.maxFileSizeLabel}/file, ${EVIDENCE_LIMITS.maxFiles} files`}
          />

          <FileList
            files={draft.evidence}
            editable
            onRemove={handleRemoveEvidence}
            onUpdateMeta={(id, patch) => {
              updateDraft({
                evidence: draft.evidence.map((e) => (e.id === id ? { ...e, ...patch } : e)),
              });
            }}
            onPreview={(file) => setPreviewFile(file)}
          />
        </Card>
      )}

      {/* STEP 6: REVIEW & SUBMIT */}
      {currentStep === 6 && (
        <div className="flex flex-col gap-5">
          <Card padding="lg" elevated className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-xl font-bold text-text-primary">Step 6: Review & Submit</h2>
                <p className="mt-1 text-sm text-text-secondary">
                  Please check your details before submitting your complaint.
                </p>
              </div>
              <Badge tone="success">
                {draft.evidence.filter((e) => e.status === 'ready').length} evidence file(s) attached
              </Badge>
            </div>

            {draft.evidence.filter((e) => e.status === 'ready').length === 0 && (
              <Alert tone="warning">
                You haven't attached any evidence files yet. You can still submit now and add evidence later in Case Details.
              </Alert>
            )}

            {/* Summary Sections */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                {
                  step: 1,
                  title: '1. Reporter & Enrollment',
                  lines: [
                    `Name: ${draft.reporterName}`,
                    `Mobile: ${draft.reporterMobile}`,
                    `Email: ${draft.reporterEmail}`,
                    `Reporting for: ${draft.reportingFor === 'myself' ? 'Myself' : `Someone else (${draft.victimRelationship})`}`,
                  ],
                },
                {
                  step: 2,
                  title: '2. Incident Details',
                  lines: [
                    `Category: ${selectedIncidentMeta?.label || draft.incidentType}`,
                    `Title: ${draft.title}`,
                    draft.financialLossAmount !== undefined
                      ? `Financial Loss: INR ${draft.financialLossAmount}`
                      : 'Financial Loss: Not specified',
                  ],
                },
                {
                  step: 3,
                  title: '3. Date, Location & Victim',
                  lines: [
                    `Incident Date: ${draft.incidentDate}`,
                    `Location: ${draft.city}, ${draft.state}, ${draft.country}`,
                    `Victim: ${draft.victimName} (${draft.victimAgeRange})`,
                  ],
                },
                {
                  step: 4,
                  title: '4. Suspect & Evidence',
                  lines: [
                    draft.suspectUnknown
                      ? 'Suspect: Unknown'
                      : `Suspect entries: ${
                          draft.suspect.phones.length +
                          draft.suspect.emails.length +
                          draft.suspect.urls.length +
                          draft.suspect.bankOrUpiIds.length
                        }`,
                    `Evidence files: ${draft.evidence.filter((e) => e.status === 'ready').length}`,
                  ],
                },
              ].map((sec) => (
                <div
                  key={sec.step}
                  className="rounded-card border border-border bg-bg-muted/30 p-4 flex flex-col justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <h3 className="text-sm font-semibold text-text-primary">{sec.title}</h3>
                      <Button
                        variant="ghost"
                        size="sm"
                        leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                        onClick={() => {
                          setReturnToReviewStep(true);
                          navigate(`/report/new/${sec.step}`);
                        }}
                      >
                        Edit
                      </Button>
                    </div>
                    <ul className="space-y-1 text-xs text-text-secondary">
                      {sec.lines.map((l, i) => (
                        <li key={i}>{l}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              ))}
            </div>

            {submitError && (
              <ErrorState
                title="Submission failed"
                message={submitError}
                onRetry={handleSubmitComplaint}
                retryLabel="Retry submission"
              />
            )}

            <Checkbox
              label="I confirm that the information provided in this complaint is true to the best of my knowledge, and I understand that filing a knowingly false complaint is punishable under law."
              checked={declarationChecked}
              onChange={(e) => {
                setDeclarationChecked(e.target.checked);
                setDeclarationError(null);
              }}
              error={declarationError || undefined}
            />

            {APP_CONFIG.enableDevTools && (
              <div className="rounded-control border border-border bg-bg-muted/50 px-3 py-2">
                <Checkbox
                  label="Dev tool: Simulate network failure on submit (to test retry & data preservation)"
                  checked={simulateFailure}
                  onChange={(e) => setSimulateFailure(e.target.checked)}
                />
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Wizard Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={handleBackStep} disabled={submitting}>
            {currentStep === 1 ? 'Back to intro' : 'Back'}
          </Button>
          <Button
            variant="ghost"
            onClick={() => setCancelConfirmOpen(true)}
            disabled={submitting}
          >
            Cancel
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              saveDraftNow();
              navigate('/home');
            }}
            disabled={submitting}
          >
            Save & exit
          </Button>
          {currentStep < 6 ? (
            <Button variant="primary" onClick={handleContinue}>
              {returnToReviewStep ? 'Save & return to review' : 'Continue'}
            </Button>
          ) : (
            <Button
              variant="primary"
              size="lg"
              loading={submitting}
              onClick={handleSubmitComplaint}
            >
              Submit complaint
            </Button>
          )}
        </div>
      </div>

      {/* Submission Progress Modal */}
      <Modal
        open={submitting && Boolean(submitStage)}
        onClose={() => {}}
        closeOnBackdrop={false}
        title="Creating your case…"
        size="sm"
      >
        <div className="space-y-4 py-2">
          <ProgressBar
            value={
              submitStage === 'enrollment'
                ? 33
                : submitStage === 'case_creation'
                ? 66
                : 95
            }
          />
          <ul className="space-y-2.5 text-sm">
            {[
              { id: 'enrollment', label: 'Case Enrollment confirmed' },
              { id: 'case_creation', label: 'Generating unique Case ID' },
              { id: 'evidence_stored', label: 'Storing evidence & SHA-256 fingerprints' },
            ].map((s) => {
              const done =
                (s.id === 'enrollment' && submitStage !== 'enrollment') ||
                (s.id === 'case_creation' && submitStage === 'evidence_stored');
              const active = s.id === submitStage;
              return (
                <li key={s.id} className="flex items-center gap-2.5">
                  {done ? (
                    <CheckCircle2 className="h-4 w-4 text-semantic-success" />
                  ) : active ? (
                    <Loader2 className="h-4 w-4 animate-spin text-brand-primary" />
                  ) : (
                    <Shield className="h-4 w-4 text-text-muted" />
                  )}
                  <span className={active ? 'font-semibold text-text-primary' : 'text-text-secondary'}>
                    {s.label}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </Modal>

      {/* Duplicate File Confirmation */}
      <ConfirmDialog
        open={Boolean(duplicatePrompt)}
        onClose={() => setDuplicatePrompt(null)}
        onConfirm={() => {
          const f = duplicatePrompt?.file;
          setDuplicatePrompt(null);
          if (f) void processSingleFile(f, true);
        }}
        title="Duplicate file detected"
        message={`"${duplicatePrompt?.file.name}" (${formatFileSize(duplicatePrompt?.file.size || 0)}) is already attached. Do you want to keep both copies?`}
        confirmLabel="Keep anyway"
        cancelLabel="Skip"
      />

      {/* Cancel Confirmation */}
      <ConfirmDialog
        open={cancelConfirmOpen}
        onClose={() => setCancelConfirmOpen(false)}
        onConfirm={() => {
          clearDraft(user);
          setCancelConfirmOpen(false);
          navigate('/report');
        }}
        title="Discard this report?"
        message="If you cancel now, your unsaved report draft will be cleared."
        confirmLabel="Discard report"
        variant="danger"
      />

      {/* Unsaved Changes Modal */}
      <UnsavedChangesModal
        open={unsavedModalOpen}
        onSaveDraft={() => {
          saveDraftNow();
          setUnsavedModalOpen(false);
          navigate('/report');
        }}
        onDiscard={() => {
          clearDraft(user);
          setUnsavedModalOpen(false);
          navigate('/report');
        }}
        onKeepEditing={() => setUnsavedModalOpen(false)}
      />

      {/* Lazy Preview Modal */}
      <Suspense fallback={null}>
        {previewFile && (
          <LazyFilePreviewModal file={previewFile} onClose={() => setPreviewFile(null)} />
        )}
      </Suspense>
    </div>
  );
};

// Re-export AlertTriangle to avoid unused import if needed
export { AlertTriangle };

