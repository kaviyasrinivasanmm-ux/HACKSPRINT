import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, HelpCircle, Plus, Search, X } from 'lucide-react';
import { officerCaseService } from '@/services/officer/officerCaseService';
import { CopyButton, SearchInput } from '@/shared/components/DataFlow';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  Select,
} from '@/shared/components/ui';
import type { Entity, EntityType, ExtendedCase } from '@/shared/types/officer';
import { useAuthStore } from '@/store/authStore';

export interface EntitiesTabProps {
  caseData: ExtendedCase;
  onCaseUpdated: (c: ExtendedCase) => void;
}

export const EntitiesTab: React.FC<EntitiesTabProps> = ({ caseData, onCaseUpdated }) => {
  const user = useAuthStore((s) => s.user);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [whyEntity, setWhyEntity] = useState<Entity | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [newType, setNewType] = useState<EntityType>('upi');
  const [newValue, setNewValue] = useState('');

  const entities = caseData.entities || [];
  const relations = caseData.relations || [];

  const filtered = useMemo(() => {
    return entities.filter((e) => {
      if (typeFilter !== 'all' && e.type !== typeFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          e.normalizedValue.toLowerCase().includes(q) ||
          e.rawValue.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [entities, typeFilter, search]);

  const handleReview = async (ent: Entity, status: 'confirmed' | 'dismissed') => {
    if (!user) return;
    const updated = await officerCaseService.updateEntityReview(
      caseData.caseId,
      ent.id,
      status,
      user
    );
    onCaseUpdated({ ...updated });
  };

  const handleAddManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newValue.trim()) return;
    const updated = await officerCaseService.addManualEntity(
      caseData.caseId,
      { type: newType, rawValue: newValue },
      user
    );
    onCaseUpdated({ ...updated });
    setNewValue('');
    setAddOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-text-primary">
            Extracted Entities ({entities.length})
          </h2>
          <p className="text-xs text-text-muted">
            URLs and domains are displayed defanged and inert. Confirm entities to include them in reports.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => setAddOpen(true)}
        >
          Add entity manually
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-8">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Filter entities (phone, UPI, domain, email)..."
            ariaLabel="Search entities"
          />
        </div>
        <div className="sm:col-span-4">
          <Select
            aria-label="Filter by entity type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All types' },
              { value: 'upi', label: 'UPI ID' },
              { value: 'phone', label: 'Phone' },
              { value: 'email', label: 'Email' },
              { value: 'url', label: 'URL (defanged)' },
              { value: 'domain', label: 'Domain' },
              { value: 'ip', label: 'IP Address' },
              { value: 'social_handle', label: 'Social Handle' },
              { value: 'crypto_wallet', label: 'Crypto Wallet' },
            ]}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Search className="h-6 w-6" />}
          title="No entities found"
          message="Run AI analysis in the AI Insights tab to extract phones, UPIs, URLs, emails, and handles."
        />
      ) : (
        <div className="space-y-2.5">
          {filtered.map((ent) => {
            const xcaseMatches = relations
              .filter((r) => r.sourceId === ent.id && r.type === 'same-entity-across-cases')
              .map((r) => r.linkedCaseId)
              .filter(Boolean) as string[];

            return (
              <Card key={ent.id} padding="sm" className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="brand">{ent.type.toUpperCase()}</Badge>
                    <span className="font-mono text-sm font-semibold text-text-primary break-all select-all">
                      {ent.normalizedValue}
                    </span>
                    <CopyButton text={ent.normalizedValue} label="Copy" />
                    <Badge tone="neutral">{Math.round(ent.confidence * 100)}%</Badge>
                    {ent.reviewStatus === 'confirmed' && <Badge tone="success">Confirmed</Badge>}
                    {ent.reviewStatus === 'dismissed' && <Badge tone="neutral">Dismissed</Badge>}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-text-muted">
                    <span>Occurrences: {ent.occurrences}</span>
                    <span>• Source: {ent.sources[0]?.field}</span>
                    {ent.flags.map((f) => (
                      <Badge key={f} tone="warning">
                        {f}
                      </Badge>
                    ))}
                  </div>
                  {xcaseMatches.length > 0 && (
                    <div className="text-xs text-semantic-warning">
                      Possible cross-case match:{' '}
                      {xcaseMatches.map((cid, idx) => (
                        <React.Fragment key={cid}>
                          {idx > 0 && ', '}
                          <Link
                            to={`/officer/cases/${cid}/overview`}
                            className="font-mono font-bold underline"
                          >
                            {cid}
                          </Link>
                        </React.Fragment>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <Button
                    variant="ghost"
                    size="sm"
                    leftIcon={<HelpCircle className="h-3.5 w-3.5" />}
                    onClick={() => setWhyEntity(ent)}
                  >
                    Why?
                  </Button>
                  <Button
                    variant={ent.reviewStatus === 'confirmed' ? 'primary' : 'outline'}
                    size="sm"
                    leftIcon={<Check className="h-3.5 w-3.5" />}
                    onClick={() => handleReview(ent, 'confirmed')}
                  >
                    Confirm
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    leftIcon={<X className="h-3.5 w-3.5" />}
                    onClick={() => handleReview(ent, 'dismissed')}
                  >
                    Dismiss
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Why Popover Modal */}
      <Modal
        open={Boolean(whyEntity)}
        onClose={() => setWhyEntity(null)}
        title="Why was this entity extracted?"
        size="sm"
      >
        {whyEntity && (
          <div className="space-y-3 text-sm">
            <p className="font-mono font-semibold text-brand-primary break-all">
              {whyEntity.normalizedValue}
            </p>
            <p className="text-text-secondary">{whyEntity.reason}</p>
            <div className="rounded-control border border-border bg-bg-muted/50 p-3 text-xs">
              <p className="font-semibold text-text-muted mb-1">Source snippet ({whyEntity.sources[0]?.field}):</p>
              <p className="font-mono text-text-primary break-all">
                "…{whyEntity.sources[0]?.snippet}…"
              </p>
            </div>
          </div>
        )}
      </Modal>

      {/* Add Manual Entity Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Entity Manually"
        size="sm"
      >
        <form onSubmit={handleAddManual} className="space-y-4">
          <Select
            label="Entity type"
            value={newType}
            onChange={(e) => setNewType(e.target.value as EntityType)}
            options={[
              { value: 'upi', label: 'UPI ID' },
              { value: 'phone', label: 'Phone Number' },
              { value: 'email', label: 'Email' },
              { value: 'domain', label: 'Domain / URL' },
              { value: 'bank_account', label: 'Bank Account' },
              { value: 'social_handle', label: 'Social Handle' },
              { value: 'crypto_wallet', label: 'Crypto Wallet' },
              { value: 'ip', label: 'IP Address' },
            ]}
          />
          <Input
            label="Value"
            required
            placeholder="e.g., suspect@okaxis"
            value={newValue}
            onChange={(e) => setNewValue(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Add & confirm
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
