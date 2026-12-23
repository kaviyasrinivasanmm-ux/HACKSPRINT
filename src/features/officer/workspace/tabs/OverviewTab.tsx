import React, { useState } from 'react';
import { Eye, EyeOff, ShieldAlert, Sparkles } from 'lucide-react';
import { sanitizeCaseForCitizen } from '@/services';
import { officerCaseService } from '@/services/officer/officerCaseService';
import {
  Alert,
  Badge,
  Button,
  Card,
  Modal,
  StatusBadge,
} from '@/shared/components/ui';
import { CASE_STATUS_META } from '@/shared/constants/caseStatus';
import type { ExtendedCase } from '@/shared/types/officer';
import { formatCurrency, maskEmail, maskPhone } from '@/shared/utils/formatters';
import { useAuthStore } from '@/store/authStore';
import { useOfficerSettingsStore } from '@/store/officerSettingsStore';

export interface OverviewTabProps {
  caseData: ExtendedCase;
}

export const OverviewTab: React.FC<OverviewTabProps> = ({ caseData }) => {
  const user = useAuthStore((s) => s.user);
  const maskByDefault = useOfficerSettingsStore((s) => s.maskSensitiveFieldsByDefault);
  const [revealed, setRevealed] = useState(!maskByDefault);
  const [citizenPreviewOpen, setCitizenPreviewOpen] = useState(false);

  const handleRevealToggle = async () => {
    const next = !revealed;
    setRevealed(next);
    if (next && user) {
      await officerCaseService.logSensitiveReveal(
        caseData.caseId,
        'reporter_contact_details',
        user
      );
    }
  };

  const citizenView = sanitizeCaseForCitizen(caseData);
  const c = caseData.complaint;

  return (
    <div className="space-y-5">
      {/* AI Summary Card */}
      <Card padding="md" className="border-brand-primary/30 bg-brand-primary-soft/20">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-brand-primary" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-text-primary">Case Summary</h2>
          </div>
          <div className="flex items-center gap-2">
            <Badge tone="info">AI-generated, review required</Badge>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Eye className="h-3.5 w-3.5" />}
              onClick={() => setCitizenPreviewOpen(true)}
            >
              Citizen view preview
            </Button>
          </div>
        </div>
        <p className="text-sm text-text-secondary leading-relaxed">
          {caseData.aiSummary ||
            'Run AI analysis in the AI Insights tab to generate an assistive summary and extract entities.'}
        </p>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Submitted Incident Data */}
        <Card padding="md" className="space-y-4">
          <h3 className="text-base font-semibold text-text-primary">Submitted Incident Details</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-xs text-text-muted">Category & Subcategory</p>
              <p className="font-medium text-text-primary">
                {caseData.category}
                {caseData.subcategory ? ` — ${caseData.subcategory}` : ''}
              </p>
            </div>
            <div>
              <p className="text-xs text-text-muted">Incident Date / Discovery</p>
              <p className="font-medium text-text-primary">
                {c.incidentDate} (Discovered: {c.discoveryDate})
              </p>
            </div>
            <div>
              <p className="text-xs text-text-muted">Location</p>
              <p className="font-medium text-text-primary">
                {c.city}, {c.state}, {c.country}
              </p>
            </div>
            <div>
              <p className="text-xs text-text-muted">Platform / Transaction ID</p>
              <p className="font-medium text-text-primary">
                {c.platformOrApp || 'N/A'} {c.transactionId ? `• ${c.transactionId}` : ''}
              </p>
            </div>
            {c.financialLossAmount !== undefined && (
              <div>
                <p className="text-xs text-text-muted">Financial Loss</p>
                <p className="font-semibold text-semantic-danger">
                  {formatCurrency(c.financialLossAmount, c.financialLossCurrency || 'INR')}
                </p>
              </div>
            )}
            <div>
              <p className="text-xs text-text-muted">Flags</p>
              <div className="flex flex-wrap gap-1.5 mt-0.5">
                {c.isOngoing && <Badge tone="danger">Ongoing</Badge>}
                {c.victimIsMinor && <Badge tone="warning">Minor Involved</Badge>}
                {!c.isOngoing && !c.victimIsMinor && <Badge>Standard</Badge>}
              </div>
            </div>
          </div>

          <div>
            <p className="text-xs text-text-muted mb-1">Citizen Narrative</p>
            <p className="whitespace-pre-wrap rounded-control border border-border bg-bg-muted/40 p-3 text-sm text-text-secondary">
              {c.description}
            </p>
          </div>
        </Card>

        {/* Reporter, Victim & Suspect Info */}
        <div className="space-y-5">
          <Card padding="md" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-text-primary">
                Reporter & Victim Contact
              </h3>
              <Button
                variant="outline"
                size="sm"
                leftIcon={revealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                onClick={handleRevealToggle}
              >
                {revealed ? 'Mask' : 'Reveal'}
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-xs text-text-muted">Reporter</p>
                <p className="font-medium text-text-primary">{c.reporterName}</p>
              </div>
              <div>
                <p className="text-xs text-text-muted">Preferred Contact</p>
                <p className="font-medium text-text-primary capitalize">
                  {c.allowOfficerContact ? c.preferredContactMethod : 'Do not contact'}
                </p>
              </div>
              <div>
                <p className="text-xs text-text-muted">Phone</p>
                <p className="font-mono text-text-primary">
                  {revealed ? c.reporterMobile : maskPhone(c.reporterMobile)}
                </p>
              </div>
              <div>
                <p className="text-xs text-text-muted">Email</p>
                <p className="font-mono text-text-primary truncate">
                  {revealed ? c.reporterEmail : maskEmail(c.reporterEmail)}
                </p>
              </div>
              <div>
                <p className="text-xs text-text-muted">Victim</p>
                <p className="font-medium text-text-primary">
                  {c.victimName} ({c.victimAgeRange})
                </p>
              </div>
              {c.victimIsMinor && c.guardianContact && (
                <div>
                  <p className="text-xs text-text-muted">Guardian Contact</p>
                  <p className="font-mono text-text-primary">
                    {revealed ? c.guardianContact : maskPhone(c.guardianContact)}
                  </p>
                </div>
              )}
            </div>
          </Card>

          <Card padding="md" className="space-y-3">
            <h3 className="text-base font-semibold text-text-primary">Suspect Info (As Submitted)</h3>
            {c.suspectUnknown ? (
              <p className="text-sm text-text-muted">Citizen marked suspect as unknown.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {[
                  { label: 'Names / Aliases', vals: c.suspect.names },
                  { label: 'Phones', vals: c.suspect.phones },
                  { label: 'Emails', vals: c.suspect.emails },
                  { label: 'Social Handles', vals: c.suspect.socialHandles },
                  { label: 'URLs (inert)', vals: c.suspect.urls },
                  { label: 'Bank / UPI IDs', vals: c.suspect.bankOrUpiIds },
                ].map(({ label, vals }) =>
                  vals.length > 0 ? (
                    <div key={label}>
                      <span className="font-semibold text-text-muted">{label}: </span>
                      <span className="font-mono text-text-primary break-all">
                        {vals.join(', ')}
                      </span>
                    </div>
                  ) : null
                )}
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Citizen View Preview Modal */}
      <Modal
        open={citizenPreviewOpen}
        onClose={() => setCitizenPreviewOpen(false)}
        title="Citizen View Preview"
        description="Read-only view of exactly what the citizen sees for this case."
        size="md"
      >
        <div className="space-y-4 text-sm">
          <Alert tone="info" title="Privacy Isolation Verified">
            Citizens never see internal notes, AI insights, extracted entities, evidence graphs, or custody logs.
          </Alert>
          <div className="rounded-card border border-border p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono font-bold text-brand-primary">{citizenView.caseId}</span>
              <StatusBadge status={citizenView.status} />
            </div>
            <p className="font-semibold text-text-primary">{citizenView.title}</p>
            <p className="text-xs text-text-secondary">
              Assigned officer: <strong>{citizenView.assignedOfficer}</strong>
            </p>
            <p className="text-xs text-text-muted">
              Status explanation: {CASE_STATUS_META[citizenView.status].explanation}
            </p>
            <p className="text-xs text-text-muted">
              Visible timeline events: {citizenView.timeline.length} • Visible evidence:{' '}
              {citizenView.evidence.length}
            </p>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export { ShieldAlert };
