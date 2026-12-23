import React, { useMemo, useState } from 'react';
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  type Edge,
  type Node,
} from 'reactflow';
import 'reactflow/dist/style.css';
import { Download, Network, Table as TableIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { appendAudit } from '@/services/officer/officerCaseService';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Select,
  Toggle,
} from '@/shared/components/ui';
import type { ExtendedCase } from '@/shared/types/officer';
import { useAuthStore } from '@/store/authStore';
import { useOfficerSettingsStore } from '@/store/officerSettingsStore';

export interface GraphTabProps {
  caseData: ExtendedCase;
  onRunAi?: () => void;
}

export const GraphTab: React.FC<GraphTabProps> = ({ caseData, onRunAi }) => {
  const user = useAuthStore((s) => s.user);
  const defaultLayout = useOfficerSettingsStore((s) => s.defaultGraphLayout);
  const [viewMode, setViewMode] = useState<'graph' | 'table'>('graph');
  const [layout, setLayout] = useState<'force' | 'hierarchical' | 'radial'>(defaultLayout);
  const [showLinkedCases, setShowLinkedCases] = useState(true);
  const [minConfidence, setMinConfidence] = useState(0.5);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const entities = (caseData.entities || []).filter(
    (e) => e.reviewStatus !== 'dismissed' && e.confidence >= minConfidence
  );
  const relations = (caseData.relations || []).filter(
    (r) =>
      !r.dismissed &&
      r.confidence >= minConfidence &&
      (showLinkedCases || r.type !== 'same-entity-across-cases')
  );

  const { nodes, edges } = useMemo(() => {
    const builtNodes: Node[] = [
      {
        id: `case:${caseData.caseId}`,
        position: { x: 320, y: 60 },
        data: { label: `Case ${caseData.caseId}` },
        style: {
          background: 'var(--brand-primary)',
          color: 'var(--text-inverse)',
          border: '2px solid var(--brand-primary-hover)',
          borderRadius: '10px',
          fontWeight: 700,
          padding: '10px 14px',
        },
      },
    ];

    const builtEdges: Edge[] = [];

    entities.forEach((ent, idx) => {
      const angle = (idx / Math.max(1, entities.length)) * Math.PI * 2;
      const pos =
        layout === 'hierarchical'
          ? { x: 80 + (idx % 4) * 190, y: 200 + Math.floor(idx / 4) * 110 }
          : layout === 'radial'
          ? {
              x: 320 + Math.cos(angle) * 220,
              y: 220 + Math.sin(angle) * 150,
            }
          : { x: 100 + (idx % 3) * 230, y: 190 + Math.floor(idx / 3) * 110 };

      builtNodes.push({
        id: ent.id,
        position: pos,
        data: { label: `${ent.type.toUpperCase()}: ${ent.normalizedValue}` },
        style: {
          background: 'var(--bg-surface)',
          color: 'var(--text-primary)',
          border: '2px solid var(--brand-accent)',
          borderRadius: '8px',
          fontSize: '12px',
          padding: '8px 12px',
        },
      });

      builtEdges.push({
        id: `e-case-${ent.id}`,
        source: `case:${caseData.caseId}`,
        target: ent.id,
        label: 'contains',
        style: { stroke: 'var(--border-strong)' },
      });
    });

    const addedLinked = new Set<string>();
    relations.forEach((rel) => {
      if (rel.type === 'same-entity-across-cases' && rel.linkedCaseId) {
        const lid = `case:${rel.linkedCaseId}`;
        if (!addedLinked.has(lid)) {
          addedLinked.add(lid);
          builtNodes.push({
            id: lid,
            position: { x: 580, y: 100 + addedLinked.size * 90 },
            data: { label: `Linked: ${rel.linkedCaseId}` },
            style: {
              background: 'var(--color-warning-bg)',
              color: 'var(--text-primary)',
              border: '2px dashed var(--color-warning)',
              borderRadius: '10px',
              fontSize: '12px',
              padding: '8px 12px',
            },
          });
        }
      }

      builtEdges.push({
        id: rel.id,
        source: rel.sourceId,
        target: rel.targetId,
        label: rel.type.replace(/-/g, ' '),
        animated: rel.type === 'same-entity-across-cases',
        style: {
          stroke:
            rel.type === 'same-entity-across-cases'
              ? 'var(--color-warning)'
              : 'var(--brand-primary)',
        },
      });
    });

    return { nodes: builtNodes, edges: builtEdges };
  }, [caseData.caseId, entities, relations, layout]);

  const handleExportJson = () => {
    const payload = { caseId: caseData.caseId, nodes, edges };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `evidence-graph-${caseData.caseId}.json`;
    a.click();
    URL.revokeObjectURL(url);
    if (user) {
      appendAudit({
        caseId: caseData.caseId,
        action: 'EXPORT_AUDIT',
        actor: user,
        summary: `Exported evidence graph JSON for ${caseData.caseId}`,
      });
    }
  };

  if ((caseData.entities || []).length === 0) {
    return (
      <EmptyState
        icon={<Network className="h-6 w-6" />}
        title="Run AI analysis to build the evidence graph"
        message="Once entities and correlations are extracted, an interactive graph will appear here."
        actionLabel={onRunAi ? 'Go to AI Insights' : undefined}
        onAction={onRunAi}
      />
    );
  }

  const selectedEntity = entities.find((e) => e.id === selectedNodeId);

  return (
    <div className="space-y-4">
      {/* Controls Bar */}
      <Card padding="sm" className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-40">
            <Select
              aria-label="Graph layout"
              value={layout}
              onChange={(e) => setLayout(e.target.value as 'force' | 'hierarchical' | 'radial')}
              options={[
                { value: 'force', label: 'Cluster layout' },
                { value: 'hierarchical', label: 'Grid / Hierarchy' },
                { value: 'radial', label: 'Radial layout' },
              ]}
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-text-secondary">
            <span>Min confidence: {Math.round(minConfidence * 100)}%</span>
            <input
              type="range"
              min={0.3}
              max={0.95}
              step={0.05}
              value={minConfidence}
              onChange={(e) => setMinConfidence(Number(e.target.value))}
            />
          </label>
          <Toggle
            label="Show linked cases"
            checked={showLinkedCases}
            onChange={setShowLinkedCases}
          />
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            leftIcon={<TableIcon className="h-4 w-4" />}
            onClick={() => setViewMode((v) => (v === 'graph' ? 'table' : 'graph'))}
          >
            {viewMode === 'graph' ? 'Table view' : 'Graph view'}
          </Button>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Download className="h-4 w-4" />}
            onClick={handleExportJson}
          >
            Export JSON
          </Button>
        </div>
      </Card>

      <div aria-live="polite" className="sr-only">
        {selectedNodeId ? `Selected node ${selectedNodeId}` : ''}
      </div>

      {viewMode === 'table' ? (
        <Card padding="md" className="space-y-4">
          <h3 className="text-base font-semibold text-text-primary">
            Graph Nodes & Relations (Accessible Table View)
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border text-xs uppercase text-text-muted">
                <tr>
                  <th className="py-2 pr-4">Source</th>
                  <th className="py-2 pr-4">Relation</th>
                  <th className="py-2 pr-4">Target</th>
                  <th className="py-2">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {relations.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2 pr-4 font-mono text-xs">{r.sourceId}</td>
                    <td className="py-2 pr-4">
                      <Badge tone="brand">{r.type}</Badge>
                    </td>
                    <td className="py-2 pr-4 font-mono text-xs">{r.targetId}</td>
                    <td className="py-2 text-xs text-text-secondary">{r.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <Card padding="none" className="lg:col-span-9 h-[460px] overflow-hidden">
            <ReactFlow
              nodes={nodes}
              edges={edges}
              fitView
              onNodeClick={(_, node) => setSelectedNodeId(node.id)}
            >
              <Background />
              <Controls />
              <MiniMap />
            </ReactFlow>
          </Card>

          <Card padding="md" className="lg:col-span-3 space-y-3">
            <h3 className="text-sm font-semibold text-text-primary">Node Inspector</h3>
            {selectedEntity ? (
              <div className="space-y-2 text-xs">
                <Badge tone="brand">{selectedEntity.type.toUpperCase()}</Badge>
                <p className="font-mono font-semibold text-text-primary break-all">
                  {selectedEntity.normalizedValue}
                </p>
                <p className="text-text-secondary">{selectedEntity.reason}</p>
                <p className="text-text-muted">
                  Confidence: {Math.round(selectedEntity.confidence * 100)}%
                </p>
              </div>
            ) : selectedNodeId?.startsWith('case:') ? (
              <div className="space-y-2 text-xs">
                <p className="font-semibold text-text-primary">{selectedNodeId}</p>
                <Link
                  to={`/officer/cases/${selectedNodeId.replace('case:', '')}/overview`}
                  className="text-brand-primary font-semibold underline"
                >
                  Open case workspace →
                </Link>
              </div>
            ) : (
              <p className="text-xs text-text-muted">
                Click any node in the graph to inspect its sources and connections.
              </p>
            )}
          </Card>
        </div>
      )}
    </div>
  );
};
