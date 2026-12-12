import React, { useState } from 'react';
import type { IncidentAnalysis, WorkspacePageId } from '../../types/incident.ts';
import { LogAnalyzerPage } from './LogAnalyzerPage.tsx';
import {
  IncidentInvestigationPage,
  RootCauseExplorerPage,
  TimelinePage,
} from './InvestigationTimelineRootCausePages.tsx';
import { LogAnalyticsPage } from './LogAnalyticsPage.tsx';
import {
  EvidenceGraphPage,
  ServiceTopologyPage,
} from './GraphTopologyConsequencePages.tsx';
import {
  IncidentMemoryPage,
  RemediationCenterPage,
  ReportsPage,
} from './RemediationMemoryReportsPages.tsx';

function TabBar<T extends string>({
  tabs,
  active,
  onChange,
}: {
  tabs: Array<{ id: T; label: string }>;
  active: T;
  onChange: (id: T) => void;
}) {
  return (
    <div className="mb-6 inline-flex flex-wrap items-center gap-1 p-1 rounded-xl border border-[var(--line)] bg-[var(--surface-subtle)]">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => onChange(t.id)}
          className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            active === t.id
              ? 'bg-[var(--surface-card)] text-slate-950 dark:text-[#fd9c36] shadow-xs border border-[var(--line)]'
              : 'text-slate-600 dark:text-[#9ca3af] hover:text-slate-950 dark:hover:text-white'
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Module 02: Upload & Logs                                                   */
/* -------------------------------------------------------------------------- */

export const LogStudioView: React.FC<{
  activeIncident: IncidentAnalysis;
  theme: 'dark' | 'light';
  onIncidentAnalyzed: (incident: IncidentAnalysis) => void;
  onNavigate: (page: WorkspacePageId) => void;
  onAskCopilot: (prompt: string) => void;
}> = ({ activeIncident, theme, onIncidentAnalyzed, onNavigate, onAskCopilot }) => {
  const [tab, setTab] = useState<'ingest' | 'explorer'>('ingest');
  return (
    <div>
      <TabBar
        tabs={[
          { id: 'ingest', label: 'Upload / Paste Logs' },
          { id: 'explorer', label: `Browse Logs (${activeIncident.metrics.totalLines})` },
        ]}
        active={tab}
        onChange={setTab}
      />
      {tab === 'ingest' ? (
        <LogAnalyzerPage
          activeIncident={activeIncident}
          theme={theme}
          onIncidentAnalyzed={onIncidentAnalyzed}
          onNavigate={onNavigate}
        />
      ) : (
        <IncidentInvestigationPage incident={activeIncident} onAskCopilot={onAskCopilot} />
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Module 03: Timeline & Cause                                                */
/* -------------------------------------------------------------------------- */

export const TimelineAndRcaView: React.FC<{
  incident: IncidentAnalysis;
  onAskCopilot: (prompt: string) => void;
  onNavigate: (page: WorkspacePageId) => void;
}> = ({ incident, onAskCopilot, onNavigate }) => {
  const [tab, setTab] = useState<'timeline' | 'rca'>('timeline');
  return (
    <div>
      <TabBar
        tabs={[
          { id: 'timeline', label: `Timeline (${incident.timeline.length})` },
          { id: 'rca', label: `Root Cause (${incident.rootCauseHypotheses.length})` },
        ]}
        active={tab}
        onChange={setTab}
      />
      {tab === 'timeline' ? (
        <TimelinePage incident={incident} onNavigate={onNavigate} />
      ) : (
        <RootCauseExplorerPage
          incident={incident}
          onAskCopilot={onAskCopilot}
          onNavigate={onNavigate}
        />
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Module 04: Charts & Map (What-If simulation removed)                       */
/* -------------------------------------------------------------------------- */

export const AnalyticsAndTopologyView: React.FC<{
  incident: IncidentAnalysis;
  theme: 'dark' | 'light';
}> = ({ incident, theme }) => {
  const [tab, setTab] = useState<'analytics' | 'topology' | 'evidence'>('analytics');
  return (
    <div>
      <TabBar
        tabs={[
          { id: 'analytics', label: 'Charts & Heatmap' },
          { id: 'topology', label: 'Service Map (2D / 3D)' },
          { id: 'evidence', label: 'Cause Graph' },
        ]}
        active={tab}
        onChange={setTab}
      />
      {tab === 'analytics' && <LogAnalyticsPage incident={incident} theme={theme} />}
      {tab === 'topology' && <ServiceTopologyPage incident={incident} theme={theme} />}
      {tab === 'evidence' && <EvidenceGraphPage incident={incident} theme={theme} />}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Module 06: Fixes & Report                                                  */
/* -------------------------------------------------------------------------- */

export const RemediationAndReportsView: React.FC<{
  incident: IncidentAnalysis;
  incidents: IncidentAnalysis[];
  onToggleRemediationDone: (incidentId: string, remId: string) => void;
  onSelectIncident: (id: string) => void;
  onDeleteIncident: (id: string) => void;
  onNavigate: (page: WorkspacePageId) => void;
}> = ({
  incident,
  incidents,
  onToggleRemediationDone,
  onSelectIncident,
  onDeleteIncident,
  onNavigate,
}) => {
  const [tab, setTab] = useState<'remediation' | 'reports' | 'memory'>('remediation');
  return (
    <div>
      <TabBar
        tabs={[
          { id: 'remediation', label: `Recommended Fixes (${incident.remediations.length})` },
          { id: 'reports', label: 'Export Report' },
          { id: 'memory', label: `Saved Runs (${incidents.length})` },
        ]}
        active={tab}
        onChange={setTab}
      />
      {tab === 'remediation' && (
        <RemediationCenterPage
          incident={incident}
          onToggleRemediationDone={onToggleRemediationDone}
        />
      )}
      {tab === 'reports' && <ReportsPage incident={incident} />}
      {tab === 'memory' && (
        <IncidentMemoryPage
          incidents={incidents}
          activeIncidentId={incident.id}
          onSelectIncident={onSelectIncident}
          onDeleteIncident={onDeleteIncident}
          onNavigate={onNavigate}
          onOpenReport={() => setTab('reports')}
        />
      )}
    </div>
  );
};
