import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckSquare,
  Edit3,
  Link2,
  MessageSquarePlus,
  Send,
  Trash2,
} from 'lucide-react';
import { officerCaseService } from '@/services/officer/officerCaseService';
import { ReAuthModal } from '@/features/officer/components/ReAuthModal';
import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  DatePicker,
  Input,
  Modal,
  Select,
  Textarea,
} from '@/shared/components/ui';
import type { RiskLevel } from '@/shared/types/models';
import type { ExtendedCase } from '@/shared/types/officer';
import { formatDateTime } from '@/shared/utils/formatters';
import { useAuthStore } from '@/store/authStore';
import { useUiStore } from '@/store/uiStore';

export interface InvestigationTabProps {
  caseData: ExtendedCase;
  onCaseUpdated: (c: ExtendedCase) => void;
}

const INFO_TEMPLATES = [
  'Please share the full bank transaction receipt or UTR reference number.',
  'Please provide the original uncropped screenshot of the suspicious message.',
  'Please confirm whether you have called helpline 1930 or informed your bank.',
];

export const InvestigationTab: React.FC<InvestigationTabProps> = ({
  caseData,
  onCaseUpdated,
}) => {
  const user = useAuthStore((s) => s.user);
  const addToast = useUiStore((s) => s.addToast);

  // Notes
  const [noteInput, setNoteInput] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editNoteText, setEditNoteText] = useState('');
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [deleteReason, setDeleteReason] = useState('');
  const [reAuthOpen, setReAuthOpen] = useState(false);

  // Tasks
  const [taskTitle, setTaskTitle] = useState('');
  const [taskPriority, setTaskPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [taskDue, setTaskDue] = useState('');

  // Info request
  const [reqMessage, setReqMessage] = useState('');
  const [reqTypes, setReqTypes] = useState<string[]>(['Screenshot']);
  const [reqDue, setReqDue] = useState('');
  const [sendingReq, setSendingReq] = useState(false);

  // Findings
  const [findingTitle, setFindingTitle] = useState('');
  const [findingDesc, setFindingDesc] = useState('');
  const [findingConf, setFindingConf] = useState<RiskLevel>('medium');

  // Case links
  const [linkCaseId, setLinkCaseId] = useState('');
  const [linkReason, setLinkReason] = useState('');

  if (!user) return null;

  const activeNotes = (caseData.notes || []).filter((n) => !n.deleted);

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteInput.trim()) return;
    const updated = await officerCaseService.addNote(caseData.caseId, noteInput, user);
    onCaseUpdated({ ...updated });
    setNoteInput('');
    addToast({ tone: 'success', message: 'Internal note saved.' });
  };

  const handleSaveEditNote = async () => {
    if (!editingNoteId || !editNoteText.trim()) return;
    const updated = await officerCaseService.editNote(
      caseData.caseId,
      editingNoteId,
      editNoteText
    );
    onCaseUpdated({ ...updated });
    setEditingNoteId(null);
  };

  const handleConfirmDeleteNote = async () => {
    if (!deleteTargetId) return;
    const updated = await officerCaseService.softDeleteNote(
      caseData.caseId,
      deleteTargetId,
      deleteReason || 'Removed by officer',
      user
    );
    onCaseUpdated({ ...updated });
    setDeleteTargetId(null);
    setDeleteReason('');
    addToast({ tone: 'info', message: 'Note soft-deleted and logged.' });
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    const updated = await officerCaseService.addTask(
      caseData.caseId,
      { title: taskTitle, priority: taskPriority, dueDate: taskDue || undefined },
      user
    );
    onCaseUpdated({ ...updated });
    setTaskTitle('');
    setTaskDue('');
  };

  const handleSendInfoRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqMessage.trim()) return;
    setSendingReq(true);
    try {
      const updated = await officerCaseService.sendInfoRequest(
        caseData.caseId,
        reqMessage,
        reqTypes,
        reqDue || undefined,
        user
      );
      onCaseUpdated({ ...updated });
      setReqMessage('');
      addToast({
        tone: 'success',
        message: 'Information request sent to citizen. Status updated to Action Needed.',
      });
    } finally {
      setSendingReq(false);
    }
  };

  const handleAddFinding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!findingTitle.trim() || !findingDesc.trim()) return;
    const updated = await officerCaseService.addFinding(
      caseData.caseId,
      { title: findingTitle, description: findingDesc, confidence: findingConf, linkedRefs: [] },
      user
    );
    onCaseUpdated({ ...updated });
    setFindingTitle('');
    setFindingDesc('');
    addToast({ tone: 'success', message: 'Finding recorded for report.' });
  };

  const handleLinkCase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkCaseId.trim() || !linkReason.trim()) return;
    try {
      const updated = await officerCaseService.linkRelatedCase(
        caseData.caseId,
        linkCaseId.trim(),
        linkReason,
        user
      );
      onCaseUpdated({ ...updated });
      setLinkCaseId('');
      setLinkReason('');
      addToast({ tone: 'success', message: 'Related case linked.' });
    } catch (err) {
      addToast({
        tone: 'danger',
        message: err instanceof Error ? err.message : 'Unable to link case.',
      });
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left Column: Citizen Info Request + Findings + Case Links */}
      <div className="lg:col-span-6 space-y-6">
        <Card padding="md" className="space-y-4">
          <div className="flex items-center gap-2">
            <Send className="h-4 w-4 text-brand-primary" />
            <h2 className="text-base font-semibold text-text-primary">
              Request Information from Citizen
            </h2>
          </div>
          <p className="text-xs text-text-muted">
            Sends a plain-language request to the citizen's Case Details page and updates status to <strong>Additional Info Required</strong>.
          </p>
          <div className="flex flex-wrap gap-1.5">
            {INFO_TEMPLATES.map((tpl, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setReqMessage(tpl)}
                className="rounded-full border border-border bg-bg-muted/50 px-2.5 py-1 text-[11px] text-text-secondary hover:border-brand-primary"
              >
                Template {i + 1}
              </button>
            ))}
          </div>
          <form onSubmit={handleSendInfoRequest} className="space-y-3">
            <Textarea
              label="Plain-language request"
              required
              placeholder="Ask clearly what document or clarification is needed..."
              value={reqMessage}
              onChange={(e) => setReqMessage(e.target.value)}
            />
            <div className="flex flex-wrap gap-3">
              {['Screenshot', 'Transaction proof', 'Chat log', 'Bank PDF'].map((t) => (
                <Checkbox
                  key={t}
                  label={t}
                  checked={reqTypes.includes(t)}
                  onChange={(e) =>
                    setReqTypes((prev) =>
                      e.target.checked ? [...prev, t] : prev.filter((x) => x !== t)
                    )
                  }
                />
              ))}
            </div>
            <DatePicker
              label="Optional due date"
              value={reqDue}
              onChange={(e) => setReqDue(e.target.value)}
            />
            <Button type="submit" variant="primary" size="sm" loading={sendingReq}>
              Send request to citizen
            </Button>
          </form>
        </Card>

        <Card padding="md" className="space-y-4">
          <h2 className="text-base font-semibold text-text-primary">
            Officer Findings ({(caseData.findings || []).length})
          </h2>
          {(caseData.findings || []).map((f) => (
            <div key={f.id} className="rounded-control border border-border bg-bg-muted/30 p-3 text-sm">
              <div className="flex items-center justify-between">
                <strong className="text-text-primary">{f.title}</strong>
                <Badge tone={f.confidence === 'high' ? 'success' : 'warning'}>
                  {f.confidence} confidence
                </Badge>
              </div>
              <p className="mt-1 text-xs text-text-secondary">{f.description}</p>
            </div>
          ))}
          <form onSubmit={handleAddFinding} className="space-y-3 border-t border-border pt-3">
            <Input
              label="Finding title"
              required
              placeholder="e.g., Beneficiary UPI reused across 3 phishing reports"
              value={findingTitle}
              onChange={(e) => setFindingTitle(e.target.value)}
            />
            <Textarea
              label="Finding details"
              required
              value={findingDesc}
              onChange={(e) => setFindingDesc(e.target.value)}
            />
            <Select
              label="Confidence"
              value={findingConf}
              onChange={(e) => setFindingConf(e.target.value as RiskLevel)}
              options={[
                { value: 'high', label: 'High' },
                { value: 'medium', label: 'Medium' },
                { value: 'low', label: 'Low' },
              ]}
            />
            <Button type="submit" variant="outline" size="sm">
              Add finding
            </Button>
          </form>
        </Card>

        <Card padding="md" className="space-y-3">
          <div className="flex items-center gap-2">
            <Link2 className="h-4 w-4 text-brand-primary" />
            <h2 className="text-base font-semibold text-text-primary">Linked Cases</h2>
          </div>
          {(caseData.caseLinks || []).map((l) => (
            <div key={l.id} className="flex items-center justify-between text-xs rounded border border-border p-2.5">
              <div>
                <Link
                  to={`/officer/cases/${l.linkedCaseId}/overview`}
                  className="font-mono font-bold text-brand-primary underline"
                >
                  {l.linkedCaseId}
                </Link>
                <p className="text-text-secondary mt-0.5">{l.reason}</p>
              </div>
            </div>
          ))}
          <form onSubmit={handleLinkCase} className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
            <Input
              label="Related Case ID"
              placeholder="HS-2026-004833"
              value={linkCaseId}
              onChange={(e) => setLinkCaseId(e.target.value)}
            />
            <Input
              label="Link reason"
              placeholder="Shared UPI / phone"
              value={linkReason}
              onChange={(e) => setLinkReason(e.target.value)}
            />
            <div className="sm:col-span-2">
              <Button type="submit" variant="outline" size="sm">
                Link case
              </Button>
            </div>
          </form>
        </Card>
      </div>

      {/* Right Column: Internal Notes + Tasks */}
      <div className="lg:col-span-6 space-y-6">
        <Card padding="md" className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquarePlus className="h-4 w-4 text-brand-primary" />
              <h2 className="text-base font-semibold text-text-primary">
                Internal Investigator Notes ({activeNotes.length})
              </h2>
            </div>
            <Badge tone="neutral">Internal only</Badge>
          </div>
          <Alert tone="info">
            Internal notes are never visible to citizens.
          </Alert>
          <form onSubmit={handleAddNote} className="space-y-2.5">
            <Textarea
              label="New internal note"
              placeholder="Record observations, bank subpoena status, or next steps..."
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
            />
            <Button type="submit" variant="primary" size="sm">
              Save note
            </Button>
          </form>

          <div className="space-y-2.5">
            {activeNotes.map((n) => (
              <div key={n.id} className="rounded-control border border-border bg-bg-muted/30 p-3 text-sm space-y-1.5">
                <div className="flex items-center justify-between text-xs text-text-muted">
                  <span>
                    <strong className="text-text-primary">{n.authorName}</strong> •{' '}
                    {formatDateTime(n.createdAt)} {n.edited && '(edited)'}
                  </span>
                  {n.authorId === user.id && (
                    <div className="flex gap-1">
                      <button
                        type="button"
                        aria-label="Edit note"
                        onClick={() => {
                          setEditingNoteId(n.id);
                          setEditNoteText(n.content);
                        }}
                        className="p-1 hover:text-brand-primary"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Delete note"
                        onClick={() => setDeleteTargetId(n.id)}
                        className="p-1 hover:text-semantic-danger"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
                <p className="text-text-primary whitespace-pre-wrap">{n.content}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card padding="md" className="space-y-4">
          <div className="flex items-center gap-2">
            <CheckSquare className="h-4 w-4 text-brand-primary" />
            <h2 className="text-base font-semibold text-text-primary">
              Investigation Tasks ({(caseData.tasks || []).length})
            </h2>
          </div>

          <ul className="space-y-2">
            {(caseData.tasks || []).map((t) => (
              <li
                key={t.id}
                className="flex items-center justify-between gap-2 rounded-control border border-border p-2.5 text-sm"
              >
                <div>
                  <p className={t.status === 'done' ? 'line-through text-text-muted' : 'font-medium text-text-primary'}>
                    {t.title}
                  </p>
                  <p className="text-xs text-text-muted">
                    Priority: {t.priority} {t.dueDate ? `• Due ${t.dueDate}` : ''}
                  </p>
                </div>
                <Select
                  aria-label={`Status for ${t.title}`}
                  value={t.status}
                  onChange={async (e) => {
                    const updated = await officerCaseService.updateTaskStatus(
                      caseData.caseId,
                      t.id,
                      e.target.value as 'todo' | 'in_progress' | 'done'
                    );
                    onCaseUpdated({ ...updated });
                  }}
                  options={[
                    { value: 'todo', label: 'To do' },
                    { value: 'in_progress', label: 'In progress' },
                    { value: 'done', label: 'Done' },
                  ]}
                />
              </li>
            ))}
          </ul>

          <form onSubmit={handleAddTask} className="space-y-3 border-t border-border pt-3">
            <Input
              label="New task"
              placeholder="e.g., Request UPI beneficiary KYC from Axis Bank"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
            />
            <div className="grid grid-cols-2 gap-3">
              <Select
                label="Priority"
                value={taskPriority}
                onChange={(e) => setTaskPriority(e.target.value as 'low' | 'medium' | 'high')}
                options={[
                  { value: 'low', label: 'Low' },
                  { value: 'medium', label: 'Medium' },
                  { value: 'high', label: 'High' },
                ]}
              />
              <DatePicker label="Due date" value={taskDue} onChange={(e) => setTaskDue(e.target.value)} />
            </div>
            <Button type="submit" variant="outline" size="sm">
              Add task
            </Button>
          </form>
        </Card>
      </div>

      {/* Edit Note Modal */}
      <Modal
        open={Boolean(editingNoteId)}
        onClose={() => setEditingNoteId(null)}
        title="Edit Internal Note"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setEditingNoteId(null)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleSaveEditNote}>
              Save
            </Button>
          </>
        }
      >
        <Textarea
          label="Note content"
          value={editNoteText}
          onChange={(e) => setEditNoteText(e.target.value)}
        />
      </Modal>

      {/* Soft Delete Note Modal */}
      <Modal
        open={Boolean(deleteTargetId) && !reAuthOpen}
        onClose={() => setDeleteTargetId(null)}
        title="Soft-delete Internal Note"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setDeleteTargetId(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={() => setReAuthOpen(true)}>
              Continue to verify
            </Button>
          </>
        }
      >
        <Input
          label="Reason for deletion"
          placeholder="e.g., Entered on wrong case"
          value={deleteReason}
          onChange={(e) => setDeleteReason(e.target.value)}
        />
      </Modal>

      <ReAuthModal
        open={reAuthOpen}
        onClose={() => setReAuthOpen(false)}
        actionDescription="Confirm your password to soft-delete an internal note."
        onVerified={() => {
          setReAuthOpen(false);
          void handleConfirmDeleteNote();
        }}
      />
    </div>
  );
};
