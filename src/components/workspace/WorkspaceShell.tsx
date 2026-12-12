import React, { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  GitBranch,
  Home,
  LayoutDashboard,
  Menu,
  MessageSquareCode,
  Moon,
  Search,
  Sun,
  UploadCloud,
  Wrench,
  X,
} from 'lucide-react';
import type { IncidentAnalysis, WorkspacePageId } from '../../types/incident.ts';
import { CommandPalette } from './CommandPalette.tsx';

export interface WorkspaceNavItem {
  id: WorkspacePageId;
  label: string;
  group: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const WORKSPACE_NAV_ITEMS: WorkspaceNavItem[] = [
  { id: 'command-center', label: 'Overview', group: '01 · Overview', icon: LayoutDashboard },
  { id: 'log-studio', label: 'Upload & Logs', group: '02 · Logs', icon: UploadCloud },
  { id: 'timeline-rca', label: 'Timeline & Cause', group: '03 · Cause', icon: GitBranch },
  { id: 'analytics-topology', label: 'Charts & Map', group: '04 · Visuals', icon: BarChart3 },
  { id: 'ai-copilot', label: 'AI Copilot', group: '05 · Copilot', icon: MessageSquareCode },
  { id: 'remediation-reports', label: 'Fixes & Report', group: '06 · Fix', icon: Wrench },
];

interface WorkspaceShellProps {
  activePage: WorkspacePageId;
  onNavigate: (page: WorkspacePageId) => void;
  onExitToLanding: () => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  incidents: IncidentAnalysis[];
  activeIncident: IncidentAnalysis;
  onSelectIncident: (id: string) => void;
  children: React.ReactNode;
}

export const WorkspaceShell: React.FC<WorkspaceShellProps> = ({
  activePage,
  onNavigate,
  onExitToLanding,
  theme,
  onToggleTheme,
  incidents,
  activeIncident,
  onSelectIncident,
  children,
}) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const activeNavItem = WORKSPACE_NAV_ITEMS.find((i) => i.id === activePage) ?? WORKSPACE_NAV_ITEMS[0];

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setPaletteOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  const renderSidebarLinks = (mobile = false) => (
    <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
      {WORKSPACE_NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = activePage === item.id;
        return (
          <button
            key={item.id}
            type="button"
            title={sidebarCollapsed && !mobile ? item.label : undefined}
            onClick={() => {
              onNavigate(item.id);
              if (mobile) setMobileMenuOpen(false);
            }}
            className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-medium transition-colors cursor-pointer ${
              isActive
                ? 'bg-blue-50 text-blue-700 dark:bg-[#fd9c36]/14 dark:text-[#fd9c36]'
                : 'text-slate-600 dark:text-[#b4b0a8] hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            {(!sidebarCollapsed || mobile) && (
              <span className="truncate whitespace-nowrap">{item.label}</span>
            )}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--paper)] text-[var(--ink)] transition-colors duration-200">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 border-r border-[var(--line)] bg-[var(--surface-subtle)] transition-[width] duration-200 ${
          sidebarCollapsed ? 'w-[68px]' : 'w-[244px]'
        }`}
      >
        <div className="h-14 px-3.5 border-b border-[var(--line)] flex items-center justify-between">
          {!sidebarCollapsed ? (
            <button
              type="button"
              onClick={onExitToLanding}
              className="font-display text-base font-extrabold tracking-tight text-slate-950 dark:text-[#f4f1eb] cursor-pointer whitespace-nowrap"
            >
              TRACEON
            </button>
          ) : (
            <button
              type="button"
              onClick={onExitToLanding}
              aria-label="Back to landing page"
              className="mx-auto p-1.5 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
            >
              <Activity className="w-4 h-4 text-blue-600 dark:text-[#fd9c36]" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((v) => !v)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
          >
            {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {renderSidebarLinks(false)}

        <div className="p-3 border-t border-[var(--line)]">
          <button
            type="button"
            onClick={onExitToLanding}
            className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-600 dark:text-[#b4b0a8] hover:bg-black/5 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && <span className="whitespace-nowrap">Landing Overview</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-slate-950/60"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="w-72 h-full bg-[var(--paper)] border-r border-[var(--line)] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-14 px-4 border-b border-[var(--line)] flex items-center justify-between">
              <span className="font-display text-base font-extrabold text-slate-950 dark:text-[#f4f1eb]">
                TRACEON
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderSidebarLinks(true)}
            <div className="p-3 border-t border-[var(--line)]">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onExitToLanding();
                }}
                className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-600 dark:text-[#b4b0a8] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
              >
                <Home className="w-4 h-4" />
                <span>Landing Overview</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-14 px-4 lg:px-6 border-b border-[var(--line)] bg-[var(--paper)]/95 backdrop-blur-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="hidden sm:flex items-center gap-2 font-mono text-xs text-slate-500 dark:text-[#9ca3af] whitespace-nowrap">
              <span>{activeNavItem.group}</span>
              <span>/</span>
              <span className="font-semibold text-slate-900 dark:text-[#f4f1eb]">
                {activeNavItem.label}
              </span>
            </div>

            <select
              aria-label="Active incident context"
              value={activeIncident.id}
              onChange={(e) => onSelectIncident(e.target.value)}
              className="max-w-[200px] sm:max-w-[320px] truncate rounded-lg border border-[var(--line)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:text-[#f4f1eb] focus:outline-none cursor-pointer"
            >
              {incidents.map((inc) => (
                <option key={inc.id} value={inc.id}>
                  [{inc.sourceType === 'sample' ? 'Sample' : 'Live'}] {inc.severity} · {inc.title}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--line)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs text-slate-600 dark:text-[#b4b0a8] hover:border-slate-400 dark:hover:border-slate-600 transition-colors cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden md:inline whitespace-nowrap">Search</span>
              <span className="hidden sm:inline font-mono text-[11px] opacity-70">⌘K</span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className="p-2 rounded-lg border border-[var(--line)] bg-[var(--surface-card)] text-slate-700 dark:text-[#f4f1eb] hover:border-slate-400 dark:hover:border-slate-600 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-[#fd9c36]" />
              ) : (
                <Moon className="w-4 h-4 text-blue-600" />
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        pages={WORKSPACE_NAV_ITEMS}
        incidents={incidents}
        activeIncidentId={activeIncident.id}
        theme={theme}
        onNavigate={onNavigate}
        onSelectIncident={onSelectIncident}
        onToggleTheme={onToggleTheme}
      />
    </div>
  );
};
