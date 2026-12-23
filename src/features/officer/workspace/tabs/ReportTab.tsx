import React, { useMemo, useState } from 'react';
import { CheckCircle2, Download, FileText, Lock, Printer } from 'lucide-react';
import { custodyService } from '@/services/officer/custodyService';
import { officerCaseService } from '@/services/officer/officerCaseService';
import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  Textarea,
} from '@/shared/components/ui';
import type { ExtendedCase, Report, ReportSection } from '@/shared/types/officer';
import { formatDateTime } from '@/shared/utils/formatters';
import { useAuthStore } from '@/store/authStore';
import { useUiStore } from '@/store/uiStore';

export interface ReportTabProps {
  caseData: ExtendedCase;
}

function buildInitialSections(caseData: ExtendedCase): ReportSection[] {
  const confirmedEntities = (caseData.entities || []).filter(
    (e) => e.reviewStatus === 'confirmed'
  );
  const acceptedInsights = (caseData.aiInsights || []).filter(
    (i) => i.reviewStatus === 'accepted'
  );
  const confirmedTimeline = (caseData.aiTimeline || []).filter(
    (t) => t.reviewStatus === 'confirmed'
  );
  const custody = custodyService.read(caseData.caseId);

  return [
    {
      id: 'sec-summary',
      key: 'summary',
      title: '1. Case Summary',
      enabled: true,
      content: `Case ID: ${caseData.caseId}\nTitle: ${caseData.title}\nCategory: ${caseData.category}\nStatus: ${caseData.status}\nAssigned Officer: ${caseData.assignedOfficer}`,
    },
    {
      id: 'sec-incident',
      key: 'incident',
      title: '2. Incident Description & Victim Details',
      enabled: true,
      content: `Date: ${caseData.complaint.incidentDate} | Location: ${caseData.complaint.city}, ${caseData.complaint.state}\nVictim: ${caseData.complaint.victimName} (${caseData.complaint.victimAgeRange})\n\n${caseData.complaint.description}`,
    },
    {
      id: 'sec-timeline',
      key: 'timeline',
      title: '3. Confirmed Incident Timeline',
      enabled: true,
      content:
        confirmedTimeline.length > 0
          ? confirmedTimeline
              .map((t) => `• ${formatDateTime(t.timestamp)} — ${t.title}: ${t.description}`)
              .join('\n')
          : 'No AI timeline events confirmed yet.',
    },
    {
      id: 'sec-evidence',
      key: 'evidence',
      title: '4. Evidence Inventory & Fingerprints',
      enabled: true,
      content:
        caseData.evidence.length > 0
          ? caseData.evidence
              .map(
                (e) =>
                  `• ${e.fileName} (${e.evidenceType}) | SHA-256: ${e.sha256} | Integrity: ${e.integrityStatus || 'unverified'}`
              )
              .join('\n')
          : 'No evidence attached.',
    },
    {
      id: 'sec-entities',
      key: 'entities',
      title: '5. Confirmed Entities of Interest',
      enabled: true,
      content:
        confirmedEntities.length > 0
          ? confirmedEntities
              .map((e) => `• [${e.type.toUpperCase()}] ${e.normalizedValue} (occurrences: ${e.occurrences})`)
              .join('\n')
          : 'No entities confirmed yet.',
    },
    {
      id: 'sec-ai',
      key: 'ai',
      title: `6. AI-Assisted Findings (${caseData.aiModelVersion || 'demo'})`,
      enabled: true,
      content:
        acceptedInsights.length > 0
          ? acceptedInsights
              .map(
                (i) =>
                  `• [AI-Assisted] ${i.title} (${Math.round(i.confidence * 100)}% conf): ${i.explanation}`
              )
              .join('\n')
          : 'No AI insights accepted by officer.',
    },
    {
      id: 'sec-findings',
      key: 'findings',
      title: '7. Investigator Findings & Conclusions',
      enabled: true,
      content:
        (caseData.findings || []).length > 0
          ? (caseData.findings || [])
              .map((f) => `• ${f.title} (${f.confidence} confidence): ${f.description}`)
              .join('\n')
          : 'Pending investigator conclusions.',
    },
    {
      id: 'sec-custody',
      key: 'custody',
      title: '8. Chain of Custody Summary',
      enabled: true,
      content: `Total custody entries: ${custody.length}\nLatest head hash: ${custody[custody.length - 1]?.entryHash || 'N/A'}`,
    },
  ];
}

export const ReportTab: React.FC<ReportTabProps> = ({ caseData }) => {
  const user = useAuthStore((s) => s.user);
  const addToast = useUiStore((s) => s.addToast);

  const existingReports = officerCaseService.listReports(caseData.caseId);
  const latest = existingReports[0];

  const [sections, setSections] = useState<ReportSection[]>(
    () => latest?.sections || buildInitialSections(caseData)
  );
  const [reports, setReports] = useState<Report[]>(existingReports);
  const [saving, setSaving] = useState(false);

  const unreviewedEntities = (caseData.entities || []).filter(
    (e) => e.reviewStatus === 'unreviewed'
  ).length;
  const unreviewedInsights = (caseData.aiInsights || []).filter(
    (i) => i.reviewStatus === 'unreviewed'
  ).length;

  const excludedSummary = useMemo(() => {
    const list: { label: string; reason: string }[] = [];
    if (unreviewedEntities > 0) {
      list.push({
        label: `${unreviewedEntities} unreviewed entity/entities`,
        reason: 'Only officer-confirmed entities are included automatically.',
      });
    }
    if (unreviewedInsights > 0) {
      list.push({
        label: `${unreviewedInsights} unreviewed AI insight(s)`,
        reason: 'Only officer-accepted AI insights are included automatically.',
      });
    }
    return list;
  }, [unreviewedEntities, unreviewedInsights]);

  if (!user) return null;

  const buildReportObj = (status: 'draft' | 'final'): Report => ({
    id: `rep-${caseData.caseId}-v${reports.length + 1}`,
    caseId: caseData.caseId,
    title: `Investigation Report — ${caseData.caseId}`,
    version: reports.length + 1,
    status,
    sections,
    excludedSummary,
    createdBy: user.fullName,
    createdByBadge: user.badgeId || 'CYB',
    createdAt: new Date().toISOString(),
  });

  const handleSaveDraft = async () => {
    setSaving(true);
    try {
      const rep = await officerCaseService.saveReport(buildReportObj('draft'), user);
      setReports(officerCaseService.listReports(caseData.caseId));
      addToast({ tone: 'success', message: `Saved Report v${rep.version} draft.` });
    } finally {
      setSaving(false);
    }
  };

  const handleFinalize = async () => {
    setSaving(true);
    try {
      const rep = await officerCaseService.finalizeReport(buildReportObj('final'), user);
      setReports(officerCaseService.listReports(caseData.caseId));
      addToast({
        tone: 'success',
        message: `Report v${rep.version} finalized and hashed in custody.`,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadPdf = async () => {
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF();
    doc.setFontSize(14);
    doc.text(`HACKSPRINT Investigation Report — ${caseData.caseId}`, 14, 18);
    doc.setFontSize(10);
    doc.text(
      `Officer: ${user.fullName} (${user.badgeId}) | Generated: ${new Date().toISOString()}`,
      14,
      25
    );
    let y = 34;
    for (const sec of sections.filter((s) => s.enabled)) {
      if (y > 265) {
        doc.addPage();
        y = 18;
      }
      doc.setFontSize(11);
      doc.text(sec.title, 14, y);
      y += 6;
      doc.setFontSize(9);
      const lines = doc.splitTextToSize(sec.content, 180) as string[];
      doc.text(lines, 14, y);
      y += lines.length * 4.5 + 6;
    }
    doc.save(`HACKSPRINT-Report-${caseData.caseId}.pdf`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-2">
          <FileText className="h-5 w-5 text-brand-primary" />
          <h2 className="text-lg font-semibold text-text-primary">Case Report Builder</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSections(buildInitialSections(caseData))}
          >
            Sync from case
          </Button>
          <Button variant="secondary" size="sm" loading={saving} onClick={handleSaveDraft}>
            Save draft
          </Button>
          <Button
            variant="primary"
            size="sm"
            loading={saving}
            leftIcon={<Lock className="h-3.5 w-3.5" />}
            onClick={handleFinalize}
          >
            Finalize version
          </Button>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Printer className="h-4 w-4" />}
            onClick={() => window.print()}
          >
            Print
          </Button>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Download className="h-4 w-4" />}
            onClick={handleDownloadPdf}
          >
            Download PDF
          </Button>
        </div>
      </div>

      {excludedSummary.length > 0 && (
        <Alert tone="warning" title="Unreviewed AI items excluded from report">
          <ul className="list-disc pl-5 text-xs space-y-0.5">
            {excludedSummary.map((e, i) => (
              <li key={i}>
                <strong>{e.label}:</strong> {e.reason}
              </li>
            ))}
          </ul>
        </Alert>
      )}

      {/* Editable Sections */}
      <div className="space-y-4">
        {sections.map((sec, idx) => (
          <Card key={sec.id} padding="md" className="space-y-2">
            <div className="flex items-center justify-between">
              <Checkbox
                label={<span className="font-semibold text-text-primary">{sec.title}</span>}
                checked={sec.enabled}
                onChange={(e) => {
                  const copy = [...sections];
                  copy[idx] = { ...sec, enabled: e.target.checked };
                  setSections(copy);
                }}
              />
            </div>
            {sec.enabled && (
              <Textarea
                rows={4}
                value={sec.content}
                onChange={(e) => {
                  const copy = [...sections];
                  copy[idx] = { ...sec, content: e.target.value };
                  setSections(copy);
                }}
              />
            )}
          </Card>
        ))}
      </div>

      {/* Version History */}
      {reports.length > 0 && (
        <Card padding="md" className="space-y-2">
          <h3 className="text-sm font-semibold text-text-primary">Report Version History</h3>
          <ul className="space-y-2 text-xs">
            {reports.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-2 last:border-0">
                <div className="flex items-center gap-2">
                  <Badge tone={r.status === 'final' ? 'success' : 'neutral'}>
                    v{r.version} ({r.status})
                  </Badge>
                  <span>{formatDateTime(r.createdAt)}</span>
                  {r.contentHash && (
                    <span className="font-mono text-text-muted">
                      SHA-256: {r.contentHash.slice(0, 14)}…
                    </span>
                  )}
                </div>
                {r.status === 'final' && (
                  <span className="inline-flex items-center gap-1 text-semantic-success font-medium">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Locked
                  </span>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
};
