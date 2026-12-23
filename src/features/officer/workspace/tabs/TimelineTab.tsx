import React, { useState } from 'react';
import { AlertTriangle, Check, Clock, Edit3, X } from 'lucide-react';
import { officerCaseService } from '@/services/officer/officerCaseService';
import { Timeline } from '@/shared/components/CaseTracker';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  SegmentedControl,
  Textarea,
} from '@/shared/components/ui';
import type { AiTimelineEvent, ExtendedCase } from '@/shared/types/officer';
import { formatDateTime } from '@/shared/utils/formatters';

export interface TimelineTabProps {
  caseData: ExtendedCase;
  onCaseUpdated: (c: ExtendedCase) => void;
}

export const TimelineTab: React.FC<TimelineTabProps> = ({ caseData, onCaseUpdated }) => {
  const [layer, setLayer] = useState<'incident' | 'activity'>('incident');
  const [editing, setEditing] = useState<AiTimelineEvent | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');

  const aiEvents = caseData.aiTimeline || [];

  const handleReview = async (ev: AiTimelineEvent, reviewStatus: 'confirmed' | 'dismissed') => {
    const updated = await officerCaseService.updateAiTimelineEvent(
      caseData.caseId,
      ev.id,
      { reviewStatus }
    );
    onCaseUpdated({ ...updated });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const updated = await officerCaseService.updateAiTimelineEvent(
      caseData.caseId,
      editing.id,
      { title: editTitle, description: editDesc }
    );
    onCaseUpdated({ ...updated });
    setEditing(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl<'incident' | 'activity'>
          ariaLabel="Timeline layer"
          value={layer}
          onChange={setLayer}
          options={[
            { value: 'incident', label: `Incident Timeline (${aiEvents.length})` },
            { value: 'activity', label: `Case Activity (${caseData.timeline.length})` },
          ]}
        />
      </div>

      {layer === 'activity' ? (
        <Card padding="lg">
          <Timeline events={caseData.timeline} />
        </Card>
      ) : aiEvents.length === 0 ? (
        <EmptyState
          icon={<Clock className="h-6 w-6" />}
          title="No AI incident timeline yet"
          message="Run AI analysis in the AI Insights tab to reconstruct the chronological incident timeline."
        />
      ) : (
        <div className="space-y-3">
          {aiEvents.map((ev) => (
            <Card key={ev.id} padding="md" className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="brand">{ev.type}</Badge>
                  <Badge tone="neutral">{ev.precision}</Badge>
                  <Badge tone="info">{Math.round(ev.confidence * 100)}%</Badge>
                  {ev.reviewStatus === 'confirmed' && <Badge tone="success">Confirmed</Badge>}
                  {ev.reviewStatus === 'dismissed' && <Badge tone="neutral">Dismissed</Badge>}
                </div>
                <span className="text-xs text-text-muted">{formatDateTime(ev.timestamp)}</span>
              </div>

              <h3 className="text-sm font-semibold text-text-primary">{ev.title}</h3>
              <p className="text-sm text-text-secondary">{ev.description}</p>

              {ev.inconsistencyWarning && (
                <Alert tone="warning">
                  <span className="inline-flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    {ev.inconsistencyWarning}
                  </span>
                </Alert>
              )}

              {ev.changedFrom && (
                <p className="text-[11px] text-text-muted">
                  Edited (original AI title: "{ev.changedFrom.title}")
                </p>
              )}

              <div className="flex flex-wrap gap-2 pt-1">
                <Button
                  variant={ev.reviewStatus === 'confirmed' ? 'primary' : 'outline'}
                  size="sm"
                  leftIcon={<Check className="h-3.5 w-3.5" />}
                  onClick={() => handleReview(ev, 'confirmed')}
                >
                  Confirm
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                  onClick={() => {
                    setEditing(ev);
                    setEditTitle(ev.title);
                    setEditDesc(ev.description);
                  }}
                >
                  Edit
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  leftIcon={<X className="h-3.5 w-3.5" />}
                  onClick={() => handleReview(ev, 'dismissed')}
                >
                  Dismiss
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Edit Incident Timeline Event"
        size="sm"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <Input
            label="Event title"
            required
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
          />
          <Textarea
            label="Event description"
            required
            value={editDesc}
            onChange={(e) => setEditDesc(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save changes
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
