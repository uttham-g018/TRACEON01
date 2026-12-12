import React, { useMemo, useState } from 'react';
import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  type Edge,
  type Node,
} from '@xyflow/react';
import { Box, GitBranch, Network, Play } from 'lucide-react';
import type { CausalNode, IncidentAnalysis, TopologyNode } from '../../types/incident.ts';
import { HeroTopology3D } from '../three/HeroTopology3D.tsx';

/* -------------------------------------------------------------------------- */
/* 1. Cause Graph (React Flow Cause-and-Effect)                               */
/* -------------------------------------------------------------------------- */

interface GraphProps {
  incident: IncidentAnalysis;
  theme: 'dark' | 'light';
}

export const EvidenceGraphPage: React.FC<GraphProps> = ({ incident, theme }) => {
  const [selectedNode, setSelectedNode] = useState<CausalNode | null>(
    incident.evidenceGraph.nodes[0] ?? null
  );

  const flowNodes: Node[] = useMemo(
    () =>
      incident.evidenceGraph.nodes.map((n, idx) => {
        const bg =
          n.kind === 'trigger' || n.kind === 'failure'
            ? theme === 'dark'
              ? '#2a121b'
              : '#fff1f2'
            : n.kind === 'impact'
            ? theme === 'dark'
              ? '#261a10'
              : '#fffbeb'
            : theme === 'dark'
            ? '#0e172a'
            : '#ffffff';

        const border =
          n.kind === 'trigger' || n.kind === 'failure'
            ? '#f43f5e'
            : n.kind === 'impact'
            ? '#f59e0b'
            : theme === 'dark'
            ? '#06b6d4'
            : '#2563eb';

        return {
          id: n.id,
          position: { x: (idx % 3) * 290 + 40, y: Math.floor(idx / 3) * 165 + 40 },
          data: {
            label: `${n.label}\n[${n.service}]`,
          },
          style: {
            backgroundColor: bg,
            color: theme === 'dark' ? '#f1f5f9' : '#0f172a',
            border: `1.5px solid ${border}`,
            borderRadius: '12px',
            padding: '10px 14px',
            fontSize: '12px',
            fontWeight: 600,
            whiteSpace: 'pre-line',
            width: 230,
          },
        };
      }),
    [incident.evidenceGraph.nodes, theme]
  );

  const flowEdges: Edge[] = useMemo(
    () =>
      incident.evidenceGraph.edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        label: e.label,
        animated: true,
        style: { stroke: theme === 'dark' ? '#38bdf8' : '#2563eb', strokeWidth: 2 },
        labelStyle: {
          fill: theme === 'dark' ? '#cbd5e1' : '#334155',
          fontSize: 11,
        },
      })),
    [incident.evidenceGraph.edges, theme]
  );

  return (
    <div className="space-y-6">
      <div className="pb-5 border-b border-[var(--line)] flex items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-blue-600 dark:text-[#fd9c36] inline-flex items-center gap-1.5">
            <GitBranch className="w-3.5 h-3.5" />
            <span>Cause & Effect</span>
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-slate-950 dark:text-[#f4f1eb]">
            Incident Cause Graph
          </h1>
        </div>
        <div className="text-xs text-slate-500 dark:text-[#9ca3af]">
          Click any step to read details
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 h-[460px] rounded-xl border border-[var(--line)] bg-[var(--surface-card)] overflow-hidden">
          {flowNodes.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-slate-500">
              No cause graph available for these logs yet.
            </div>
          ) : (
            <ReactFlow
              nodes={flowNodes}
              edges={flowEdges}
              fitView
              onNodeClick={(_ev, node) => {
                const found = incident.evidenceGraph.nodes.find((n) => n.id === node.id);
                if (found) setSelectedNode(found);
              }}
            >
              <Background color={theme === 'dark' ? '#1e293b' : '#cbd5e1'} gap={18} />
              <Controls />
              <MiniMap />
            </ReactFlow>
          )}
        </div>

        <div className="lg:col-span-4 rounded-xl border border-[var(--line)] bg-[var(--surface-card)] p-6 space-y-4">
          <div className="text-xs font-semibold text-slate-500 dark:text-[#9ca3af]">
            Selected Step
          </div>
          {selectedNode ? (
            <>
              <div className="font-mono text-xs font-semibold text-blue-600 dark:text-[#fd9c36]">
                {selectedNode.kind.toUpperCase()} · {selectedNode.service}
              </div>
              <h2 className="font-display text-lg font-bold text-slate-950 dark:text-[#f4f1eb]">
                {selectedNode.label}
              </h2>
              <p className="text-sm text-slate-600 dark:text-[#b4b0a8] leading-relaxed">
                {selectedNode.detail}
              </p>
              <div className="pt-3 border-t border-[var(--line)] text-xs font-mono text-slate-500">
                Matching log lines: {selectedNode.evidenceCount}
              </div>
            </>
          ) : (
            <p className="text-xs text-slate-500">Click any box on the graph.</p>
          )}
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. Service Map (2D Graph + 3D View)                                        */
/* -------------------------------------------------------------------------- */

export const ServiceTopologyPage: React.FC<GraphProps> = ({ incident, theme }) => {
  const [viewKind, setViewKind] = useState<'flow' | '3d'>('flow');
  const [animatePropagation, setAnimatePropagation] = useState(true);
  const [selectedService, setSelectedService] = useState<TopologyNode | null>(
    incident.serviceTopology.nodes[0] ?? null
  );

  const flowNodes: Node[] = useMemo(
    () =>
      incident.serviceTopology.nodes.map((n, idx) => {
        const borderColor =
          n.status === 'failing'
            ? '#f43f5e'
            : n.status === 'degraded'
            ? '#f59e0b'
            : '#10b981';

        return {
          id: n.id,
          position: { x: (idx % 3) * 260 + 50, y: Math.floor(idx / 3) * 160 + 50 },
          data: {
            label: `${n.label}\n${n.role} · ${n.errorRatePct}% err · ${n.p95LatencyMs}ms`,
          },
          style: {
            backgroundColor: theme === 'dark' ? '#0b1120' : '#ffffff',
            color: theme === 'dark' ? '#f1f5f9' : '#0f172a',
            border: `2px solid ${borderColor}`,
            borderRadius: '12px',
            padding: '10px 14px',
            fontSize: '12px',
            fontWeight: 600,
            whiteSpace: 'pre-line',
            width: 220,
          },
        };
      }),
    [incident.serviceTopology.nodes, theme]
  );

  const flowEdges: Edge[] = useMemo(
    () =>
      incident.serviceTopology.edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        label: `${e.protocol} · ${e.latencyMs}ms`,
        animated: animatePropagation && e.status !== 'normal',
        style: {
          stroke:
            e.status === 'failing'
              ? '#f43f5e'
              : e.status === 'congested'
              ? '#f59e0b'
              : '#06b6d4',
          strokeWidth: e.status === 'failing' ? 2.5 : 1.75,
        },
        labelStyle: {
          fill: theme === 'dark' ? '#cbd5e1' : '#334155',
          fontSize: 11,
        },
      })),
    [incident.serviceTopology.edges, animatePropagation, theme]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[var(--line)]">
        <div>
          <p className="text-xs font-semibold text-blue-600 dark:text-[#fd9c36] inline-flex items-center gap-1.5">
            <Network className="w-3.5 h-3.5" />
            <span>Service Connections</span>
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-slate-950 dark:text-[#f4f1eb]">
            Service Map
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {viewKind === 'flow' && (
            <button
              type="button"
              onClick={() => setAnimatePropagation((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface-card)] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-[#f4f1eb] cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{animatePropagation ? 'Pause Flow' : 'Animate Flow'}</span>
            </button>
          )}
          <div className="flex items-center gap-1 p-1 rounded-lg border border-[var(--line)] bg-[var(--surface-subtle)]">
            <button
              type="button"
              onClick={() => setViewKind('flow')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                viewKind === 'flow'
                  ? 'bg-[var(--surface-card)] text-slate-950 dark:text-[#fd9c36] border border-[var(--line)]'
                  : 'text-slate-600 dark:text-[#9ca3af]'
              }`}
            >
              <Network className="w-3.5 h-3.5" />
              <span>2D Map</span>
            </button>
            <button
              type="button"
              onClick={() => setViewKind('3d')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                viewKind === '3d'
                  ? 'bg-[var(--surface-card)] text-slate-950 dark:text-[#fd9c36] border border-[var(--line)]'
                  : 'text-slate-600 dark:text-[#9ca3af]'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              <span>3D Map</span>
            </button>
          </div>
        </div>
      </div>

      {viewKind === '3d' ? (
        <HeroTopology3D theme={theme} initialMode="cascade" />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 h-[460px] rounded-xl border border-[var(--line)] bg-[var(--surface-card)] overflow-hidden">
            <ReactFlow
              nodes={flowNodes}
              edges={flowEdges}
              fitView
              onNodeClick={(_ev, node) => {
                const found = incident.serviceTopology.nodes.find((n) => n.id === node.id);
                if (found) setSelectedService(found);
              }}
            >
              <Background color={theme === 'dark' ? '#1e293b' : '#cbd5e1'} gap={18} />
              <Controls />
              <MiniMap />
            </ReactFlow>
          </div>

          <div className="lg:col-span-4 rounded-xl border border-[var(--line)] bg-[var(--surface-card)] p-6 space-y-4">
            <div className="text-xs font-semibold text-slate-500 dark:text-[#9ca3af]">
              Service Details
            </div>
            {selectedService ? (
              <div className="space-y-3">
                <h2 className="font-mono text-lg font-bold text-slate-950 dark:text-white">
                  {selectedService.label}
                </h2>
                <div className="text-xs text-slate-500 dark:text-[#9ca3af]">
                  Role: {selectedService.role} · Status:{' '}
                  <strong
                    className={
                      selectedService.status === 'failing'
                        ? 'text-rose-600 dark:text-rose-400'
                        : selectedService.status === 'degraded'
                        ? 'text-amber-600 dark:text-[#fd9c36]'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }
                  >
                    {selectedService.status.toUpperCase()}
                  </strong>
                </div>
                <div className="grid grid-cols-3 gap-3 pt-2 border-t border-[var(--line)] font-mono tabular-nums">
                  <div>
                    <div className="text-[11px] text-slate-500">Error %</div>
                    <div className="text-base font-bold text-rose-600 dark:text-rose-400">
                      {selectedService.errorRatePct}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">P95 Latency</div>
                    <div className="text-base font-bold text-slate-900 dark:text-[#f4f1eb]">
                      {selectedService.p95LatencyMs}ms
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Traffic</div>
                    <div className="text-base font-bold text-slate-900 dark:text-[#f4f1eb]">
                      {selectedService.rps} rps
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500">Click any service on the map.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
