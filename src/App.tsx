import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { INITIAL_SAMPLE_INCIDENTS } from './data/sampleIncidents.ts';
import type { IncidentAnalysis, WorkspacePageId } from './types/incident.ts';
import { LandingPage } from './components/LandingPage.tsx';
import { WorkspaceShell } from './components/workspace/WorkspaceShell.tsx';
import { CommandCenterPage } from './components/pages/CommandCenterPage.tsx';
import { AiCopilotPage } from './components/pages/AiCopilotPage.tsx';
import {
  AnalyticsAndTopologyView,
  LogStudioView,
  RemediationAndReportsView,
  TimelineAndRcaView,
} from './components/pages/UnifiedStudioViews.tsx';

const THEME_STORAGE_KEY = 'traceon_theme_v1';
const MEMORY_STORAGE_KEY = 'traceon_live_incidents_v1';

export default function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    if (typeof window === 'undefined') return 'dark';
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'light' ? 'light' : 'dark';
  });

  const [viewMode, setViewMode] = useState<'landing' | 'workspace'>('landing');
  const [activePage, setActivePage] = useState<WorkspacePageId>('command-center');

  const [incidents, setIncidents] = useState<IncidentAnalysis[]>(() => {
    if (typeof window === 'undefined') return INITIAL_SAMPLE_INCIDENTS;
    try {
      const raw = window.localStorage.getItem(MEMORY_STORAGE_KEY);
      if (raw) {
        const savedLive = JSON.parse(raw) as IncidentAnalysis[];
        if (Array.isArray(savedLive) && savedLive.length > 0) {
          return [...savedLive, ...INITIAL_SAMPLE_INCIDENTS];
        }
      }
    } catch {
      // ignore corrupted storage
    }
    return INITIAL_SAMPLE_INCIDENTS;
  });

  const [activeIncidentId, setActiveIncidentId] = useState<string>(
    incidents[0]?.id ?? INITIAL_SAMPLE_INCIDENTS[0].id
  );
  const [copilotInitialPrompt, setCopilotInitialPrompt] = useState<string | null>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  useEffect(() => {
    const liveOnly = incidents.filter((i) => i.sourceType !== 'sample');
    try {
      window.localStorage.setItem(MEMORY_STORAGE_KEY, JSON.stringify(liveOnly));
    } catch {
      // ignore quota errors
    }
  }, [incidents]);

  const activeIncident =
    incidents.find((i) => i.id === activeIncidentId) ?? incidents[0];

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));

  const handleEnterWorkspace = (targetPage: WorkspacePageId = 'command-center') => {
    setActivePage(targetPage);
    setViewMode('workspace');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleIncidentAnalyzed = (newIncident: IncidentAnalysis) => {
    setIncidents((prev) => [newIncident, ...prev]);
    setActiveIncidentId(newIncident.id);
  };

  const handleAskCopilot = (prompt: string) => {
    setCopilotInitialPrompt(prompt);
    setActivePage('ai-copilot');
    setViewMode('workspace');
  };

  const handleToggleRemediationDone = (incidentId: string, remId: string) => {
    setIncidents((prev) =>
      prev.map((inc) =>
        inc.id !== incidentId
          ? inc
          : {
              ...inc,
              remediations: inc.remediations.map((r) =>
                r.id === remId ? { ...r, completed: !r.completed } : r
              ),
            }
      )
    );
  };

  const handleDeleteIncident = (id: string) => {
    setIncidents((prev) => {
      const remaining = prev.filter((i) => i.id !== id);
      if (activeIncidentId === id && remaining.length > 0) {
        setActiveIncidentId(remaining[0].id);
      }
      return remaining.length > 0 ? remaining : INITIAL_SAMPLE_INCIDENTS;
    });
  };

  if (viewMode === 'landing') {
    return (
      <LandingPage
        theme={theme}
        onToggleTheme={toggleTheme}
        onEnterWorkspace={handleEnterWorkspace}
      />
    );
  }

  return (
    <WorkspaceShell
      activePage={activePage}
      onNavigate={setActivePage}
      onExitToLanding={() => setViewMode('landing')}
      theme={theme}
      onToggleTheme={toggleTheme}
      incidents={incidents}
      activeIncident={activeIncident}
      onSelectIncident={setActiveIncidentId}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={`${activePage}-${activeIncident.id}`}
          initial={reducedMotion ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reducedMotion ? undefined : { opacity: 0, y: -4 }}
          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        >
          {activePage === 'command-center' && (
            <CommandCenterPage
              incident={activeIncident}
              incidents={incidents}
              theme={theme}
              onNavigate={setActivePage}
              onSelectIncident={setActiveIncidentId}
            />
          )}
          {activePage === 'log-studio' && (
            <LogStudioView
              activeIncident={activeIncident}
              theme={theme}
              onIncidentAnalyzed={handleIncidentAnalyzed}
              onNavigate={setActivePage}
              onAskCopilot={handleAskCopilot}
            />
          )}
          {activePage === 'timeline-rca' && (
            <TimelineAndRcaView
              incident={activeIncident}
              onAskCopilot={handleAskCopilot}
              onNavigate={setActivePage}
            />
          )}
          {activePage === 'analytics-topology' && (
            <AnalyticsAndTopologyView incident={activeIncident} theme={theme} />
          )}
          {activePage === 'ai-copilot' && (
            <AiCopilotPage
              incident={activeIncident}
              initialPrompt={copilotInitialPrompt}
              onConsumeInitialPrompt={() => setCopilotInitialPrompt(null)}
            />
          )}
          {activePage === 'remediation-reports' && (
            <RemediationAndReportsView
              incident={activeIncident}
              incidents={incidents}
              onToggleRemediationDone={handleToggleRemediationDone}
              onSelectIncident={setActiveIncidentId}
              onDeleteIncident={handleDeleteIncident}
              onNavigate={setActivePage}
            />
          )}
        </motion.div>
      </AnimatePresence>
    </WorkspaceShell>
  );
}
