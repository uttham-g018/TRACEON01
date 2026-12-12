import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Command,
  FileText,
  Moon,
  Search,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import type { IncidentAnalysis, WorkspacePageId } from '../../types/incident.ts';

interface NavMeta {
  id: WorkspacePageId;
  label: string;
  group: string;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  pages: NavMeta[];
  incidents: IncidentAnalysis[];
  activeIncidentId: string;
  theme: 'dark' | 'light';
  onNavigate: (page: WorkspacePageId) => void;
  onSelectIncident: (id: string) => void;
  onToggleTheme: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  pages,
  incidents,
  activeIncidentId,
  theme,
  onNavigate,
  onSelectIncident,
  onToggleTheme,
}) => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (open) setQuery('');
  }, [open]);

  const activeIncident = useMemo(
    () => incidents.find((i) => i.id === activeIncidentId) ?? incidents[0],
    [incidents, activeIncidentId]
  );

  const filteredPages = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return pages;
    return pages.filter(
      (p) => p.label.toLowerCase().includes(q) || p.group.toLowerCase().includes(q)
    );
  }, [pages, query]);

  const filteredIncidents = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return incidents;
    return incidents.filter(
      (i) =>
        i.title.toLowerCase().includes(q) ||
        i.sourceLabel.toLowerCase().includes(q) ||
        i.summary.toLowerCase().includes(q)
    );
  }, [incidents, query]);

  const matchingLogs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || q.length < 2 || !activeIncident) return [];
    return activeIncident.parsedLogs
      .filter(
        (l) =>
          l.message.toLowerCase().includes(q) ||
          l.service.toLowerCase().includes(q) ||
          l.severity.toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [query, activeIncident]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-slate-950/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pages, logs, or switch incident..."
            className="w-full bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-3 space-y-4">
          {/* Quick Actions */}
          <div>
            <div className="px-2 pb-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Actions
            </div>
            <button
              type="button"
              onClick={() => {
                onToggleTheme();
                onClose();
              }}
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-blue-600" />}
                <span>Switch to {theme === 'dark' ? 'Light' : 'Dark'} Theme</span>
              </span>
              <span className="font-mono text-[11px] text-slate-400">Theme</span>
            </button>
          </div>

          {/* Pages */}
          {filteredPages.length > 0 && (
            <div>
              <div className="px-2 pb-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Pages
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                {filteredPages.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onNavigate(p.id);
                      onClose();
                    }}
                    className="flex items-center justify-between px-3 py-2 rounded-lg text-left text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
                  >
                    <span className="font-medium truncate">{p.label}</span>
                    <span className="text-[11px] text-slate-400 shrink-0 ml-2">{p.group}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Incidents */}
          {filteredIncidents.length > 0 && (
            <div>
              <div className="px-2 pb-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Saved Incidents
              </div>
              <div className="space-y-1">
                {filteredIncidents.map((inc) => (
                  <button
                    key={inc.id}
                    type="button"
                    onClick={() => {
                      onSelectIncident(inc.id);
                      onClose();
                    }}
                    className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left text-xs hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                        {inc.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {inc.severity} · {inc.sourceLabel}
                      </div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Log Search Matches */}
          {matchingLogs.length > 0 && (
            <div>
              <div className="px-2 pb-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Matching Log Lines in Active Incident
              </div>
              <div className="space-y-1">
                {matchingLogs.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => {
                      onNavigate('log-studio');
                      onClose();
                    }}
                    className="w-full flex items-start gap-2.5 px-3 py-2 rounded-lg text-left text-xs font-mono hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                    <span className="text-slate-700 dark:text-slate-300 truncate">
                      L{l.lineNumber} [{l.service}] {l.message}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#060911] flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="w-3 h-3 text-amber-600 dark:text-amber-400" />
            <span>Quick search across pages, incidents, and logs</span>
          </span>
          <span className="inline-flex items-center gap-1 font-mono">
            <Command className="w-3 h-3" />K / ESC
          </span>
        </div>
      </div>
    </div>
  );
};
