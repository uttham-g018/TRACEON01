import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  ChevronDown,
  Cpu,
  GitBranch,
  MessageSquareCode,
  Moon,
  ShieldAlert,
  Sun,
  Zap,
} from 'lucide-react';
import type { WorkspacePageId } from '../types/incident.ts';
import { HeroTopology3D } from './three/HeroTopology3D.tsx';
import { MagneticButton } from './MagneticButton.tsx';
import {
  CircuitPipelineArtboard,
  SchematicBackdrop,
  SectionRule,
  type CircuitStage,
} from './SchematicArtboard.tsx';

interface LandingPageProps {
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onEnterWorkspace: (targetPage?: WorkspacePageId) => void;
}

const CIRCUIT_STAGES: CircuitStage[] = [
  {
    step: '01',
    label: 'Upload',
    title: 'Drop or paste your logs',
    metric: 'JSON, NDJSON & plain text',
    summary:
      'Upload log files or paste raw console output. We automatically group duplicate lines so huge logs shrink fast.',
    traceOutput: [
      'INPUT     :: 4,820 raw log lines across 6 services',
      'GROUPED   :: 26 error patterns + stack traces kept',
      'SAVED     :: 84% fewer tokens sent to AI',
    ],
  },
  {
    step: '02',
    label: 'Timeline',
    title: 'See what happened first',
    metric: 'First error → Ripple effects',
    summary:
      'Logs from all services are sorted by time so you can spot the first failure before downstream timeouts start.',
    traceOutput: [
      '14:02:05Z  [First]   postgres-primary :: table lock wait 940ms',
      '14:04:01Z  [Ripple]  order-engine :: connection pool timed out',
      '14:06:22Z  [Impact]  edge-gateway :: 504 errors spiked',
    ],
  },
  {
    step: '03',
    label: 'Diagnose',
    title: 'Get ranked root causes',
    metric: 'Backed by exact line numbers',
    summary:
      'AI reads the cleaned logs, explains what most likely broke, and links every claim back to real log lines.',
    traceOutput: [
      'LIKELY (96%) :: Slow query lock on inventory table filled DB pool',
      'SECONDARY    :: Cache miss spike slowed recovery',
      'PROOF        :: Lines L3, L4, L5, L11',
    ],
  },
  {
    step: '04',
    label: 'Fix',
    title: 'Copy fixes & export report',
    metric: 'Ready-to-run commands & Markdown',
    summary:
      'Ask follow-up questions in AI Copilot, copy SQL or config fixes, and download a clean incident report.',
    traceOutput: [
      'FIX     :: SET statement_timeout = 15s on batch role',
      'CHECK   :: Confirm DB pool usage stays below 50%',
      'EXPORT  :: incident-postmortem.md & .json ready',
    ],
  },
];

const FAQ_ITEMS = [
  {
    q: 'Does it actually analyze my uploaded logs?',
    a: 'Yes. Your uploaded or pasted logs are parsed locally first and then sent to Gemini to generate root causes, timelines, and fixes. Built-in demos are always clearly marked as samples.',
  },
  {
    q: 'Why does it group repeated log lines?',
    a: 'Production logs repeat the same message thousands of times with different IDs or timestamps. Grouping them removes noise and saves AI tokens without losing stack traces.',
  },
  {
    q: 'Is my API key safe?',
    a: 'Yes. All AI requests run on the Node/Express backend using your server environment variable. Nothing secret is ever exposed in the browser.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  theme,
  onToggleTheme,
  onEnterWorkspace,
}) => {
  const [activeStage, setActiveStage] = useState(0);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [selectedNode, setSelectedNode] = useState('postgres-primary');
  const [cursorGlow, setCursorGlow] = useState({ x: 52, y: 28 });
  const reducedMotion = useReducedMotion();

  const handleHeroPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (reducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setCursorGlow({
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
    });
  };

  return (
    <div className="min-h-screen bg-[var(--paper)] text-[var(--ink)] transition-colors duration-200">
      {/* Strict 3-Zone Header */}
      <header className="sticky top-0 z-40 border-b border-[var(--line)] bg-[var(--paper)]/92 backdrop-blur-md">
        <div className="mx-auto max-w-[1320px] px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-extrabold tracking-tight text-slate-950 dark:text-[#f4f1eb] whitespace-nowrap shrink-0"
          >
            TRACEON
          </a>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600 dark:text-[#b4b0a8]">
            <a href="#pipeline" className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              How it works
            </a>
            <a href="#workspace" className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Tools
            </a>
            <a href="#faq" className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              FAQ
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => onEnterWorkspace('command-center')}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-950 hover:bg-slate-800 dark:bg-[#fd9c36] dark:hover:bg-[#ffae57] px-4 py-2 text-xs font-bold text-white dark:text-[#08090c] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Open App</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section
        id="top"
        onPointerMove={handleHeroPointerMove}
        className="relative overflow-hidden"
      >
        <SchematicBackdrop variant="hero" />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              theme === 'dark'
                ? `radial-gradient(560px circle at ${cursorGlow.x}% ${cursorGlow.y}%, rgba(253, 156, 54, 0.09), rgba(34, 211, 238, 0.06) 45%, transparent 72%)`
                : `radial-gradient(560px circle at ${cursorGlow.x}% ${cursorGlow.y}%, rgba(37, 99, 235, 0.07), rgba(217, 119, 6, 0.04) 45%, transparent 72%)`,
          }}
        />

        <div className="relative mx-auto max-w-[1320px] px-6 pt-10 pb-16 lg:pt-14 lg:pb-20">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-8 border-b border-[var(--line)]">
            <span className="font-mono text-[11px] tracking-[0.08em] text-slate-600 dark:text-[#b4b0a8]">
              AI LOG ANALYZER · SERVICE MAP · ROOT CAUSE FINDER
            </span>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--line)] bg-[var(--surface-card)] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-[#f4f1eb] hover:border-slate-400 dark:hover:border-slate-600 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-3.5 h-3.5 text-[#fd9c36]" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-blue-600" />
              )}
              <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
          </div>

          <div className="pt-10 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
            <motion.div
              initial={reducedMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-5"
            >
              <h1
                className="font-display font-extrabold tracking-[-0.025em] text-slate-950 dark:text-[#f4f1eb] text-balance leading-[1.03]"
                style={{ fontSize: 'clamp(2.5rem, 4.4vw, 4.1rem)' }}
              >
                From Log Chaos to{' '}
                <span className="text-blue-600 dark:text-[#fd9c36]">
                  Root-Cause Clarity.
                </span>
              </h1>

              <p className="mt-5 text-base lg:text-lg leading-relaxed text-slate-600 dark:text-[#b4b0a8] max-w-lg">
                Upload or paste messy server logs. TRACEON cuts out repeated noise, maps service failures, and tells you what broke and how to fix it.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <MagneticButton
                  type="button"
                  onClick={() => onEnterWorkspace('log-studio')}
                  className="inline-flex items-center gap-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 dark:bg-[#fd9c36] dark:hover:bg-[#ffae57] px-6 py-3.5 text-sm font-bold text-white dark:text-[#08090c] transition-colors cursor-pointer"
                >
                  <span>Analyze Logs</span>
                  <ArrowRight className="w-4 h-4" />
                </MagneticButton>

                <button
                  type="button"
                  onClick={() => onEnterWorkspace('ai-copilot')}
                  className="inline-flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface-card)] hover:border-slate-400 dark:hover:border-slate-600 px-5 py-3.5 text-sm font-semibold text-slate-800 dark:text-[#f4f1eb] transition-colors cursor-pointer"
                >
                  <MessageSquareCode className="w-4 h-4 text-blue-600 dark:text-cyan-400" />
                  <span>Ask AI Copilot</span>
                </button>
              </div>

              <div className="mt-8 pt-5 border-t border-[var(--line)] flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500 dark:text-[#9ca3af]">
                <span>
                  Selected:{' '}
                  <strong className="font-mono text-slate-900 dark:text-[#f4f1eb]">
                    {selectedNode}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => onEnterWorkspace('analytics-topology')}
                  className="font-medium text-blue-600 dark:text-cyan-400 hover:underline cursor-pointer"
                >
                  Open full map
                </button>
              </div>
            </motion.div>

            <motion.div
              id="topology"
              initial={reducedMotion ? false : { opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.45, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-7 relative"
            >
              <div aria-hidden="true" className="hidden sm:block absolute -top-2 -left-2 w-4 h-4 border-t border-l border-amber-500/70 z-20 pointer-events-none" />
              <div aria-hidden="true" className="hidden sm:block absolute -bottom-2 -right-2 w-4 h-4 border-b border-r border-cyan-400/70 z-20 pointer-events-none" />
              <HeroTopology3D
                theme={theme}
                initialMode="cascade"
                onSelectService={(id) => setSelectedNode(id)}
              />
            </motion.div>
          </div>

          {/* 4 Simple Stats */}
          <div className="mt-14 pt-8 border-t border-[var(--line)] grid grid-cols-2 lg:grid-cols-4 gap-8">
            <div>
              <div className="font-mono text-2xl lg:text-3xl font-bold tabular-nums text-slate-950 dark:text-[#f4f1eb]">
                ~80% Less
              </div>
              <div className="mt-1 text-xs text-slate-600 dark:text-[#9ca3af]">
                Duplicate log noise removed automatically
              </div>
            </div>
            <div>
              <div className="font-mono text-2xl lg:text-3xl font-bold tabular-nums text-slate-950 dark:text-[#f4f1eb]">
                6 Tools
              </div>
              <div className="mt-1 text-xs text-slate-600 dark:text-[#9ca3af]">
                Logs, timeline, charts, map, AI chat, and report
              </div>
            </div>
            <div>
              <div className="font-mono text-2xl lg:text-3xl font-bold tabular-nums text-slate-950 dark:text-[#f4f1eb]">
                Line-Cited
              </div>
              <div className="mt-1 text-xs text-slate-600 dark:text-[#9ca3af]">
                Every AI answer points to real log lines
              </div>
            </div>
            <div>
              <div className="font-mono text-2xl lg:text-3xl font-bold tabular-nums text-slate-950 dark:text-[#f4f1eb]">
                1-Click Export
              </div>
              <div className="mt-1 text-xs text-slate-600 dark:text-[#9ca3af]">
                Download clean Markdown or JSON reports
              </div>
            </div>
          </div>
        </div>
      </section>

      <SectionRule index="01" />

      {/* Section 01: Interactive 4-Step Pipeline */}
      <section id="pipeline" className="py-20 bg-[var(--surface-subtle)]">
        <div className="mx-auto max-w-[1320px] px-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
            <div className="max-w-xl">
              <div className="font-mono text-[11px] font-bold tracking-[0.14em] text-amber-600 dark:text-[#fd9c36]">
                HOW IT WORKS
              </div>
              <h2 className="mt-2 font-display text-3xl lg:text-4xl font-bold tracking-tight text-slate-950 dark:text-[#f4f1eb] text-balance">
                Four simple steps from raw logs to a working fix.
              </h2>
            </div>
            <div className="font-mono text-xs text-slate-500 dark:text-[#9ca3af]">
              Click any step to preview
            </div>
          </div>

          <CircuitPipelineArtboard
            stages={CIRCUIT_STAGES}
            activeIndex={activeStage}
            onSelect={setActiveStage}
          />
        </div>
      </section>

      <SectionRule index="02" />

      {/* Section 02: 6 Workspace Tools */}
      <section id="workspace" className="py-20">
        <div className="mx-auto max-w-[1320px] px-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
            <div className="max-w-xl">
              <div className="font-mono text-[11px] font-bold tracking-[0.14em] text-blue-600 dark:text-cyan-400">
                INSIDE THE APP
              </div>
              <h2 className="mt-2 font-display text-3xl lg:text-4xl font-bold tracking-tight text-slate-950 dark:text-[#f4f1eb] text-balance">
                Everything you need in six clear views.
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onEnterWorkspace('command-center')}
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--line)] bg-[var(--surface-card)] px-4 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#f4f1eb] hover:border-slate-400 dark:hover:border-slate-600 cursor-pointer self-start lg:self-auto"
            >
              <span>Open Overview</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              {
                id: 'command-center' as const,
                index: '01',
                icon: Zap,
                name: 'Overview',
                desc: 'See error counts, top root cause, and affected services at a glance.',
              },
              {
                id: 'log-studio' as const,
                index: '02',
                icon: Cpu,
                name: 'Upload & Logs',
                desc: 'Drop a file or paste logs, filter by service or level, and inspect stack traces.',
              },
              {
                id: 'timeline-rca' as const,
                index: '03',
                icon: GitBranch,
                name: 'Timeline & Cause',
                desc: 'Follow events in order and read ranked root-cause explanations.',
              },
              {
                id: 'analytics-topology' as const,
                index: '04',
                icon: ShieldAlert,
                name: 'Charts & Map',
                desc: 'View error graphs, heatmaps, and interactive 2D or 3D service maps.',
              },
              {
                id: 'ai-copilot' as const,
                index: '05',
                icon: MessageSquareCode,
                name: 'AI Copilot',
                desc: 'Ask questions about your logs and get answers tied to real line numbers.',
              },
              {
                id: 'remediation-reports' as const,
                index: '06',
                icon: ArrowRight,
                name: 'Fixes & Report',
                desc: 'Copy recommended code/SQL fixes and export a Markdown or JSON report.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onEnterWorkspace(item.id)}
                  className="group text-left rounded-2xl border border-[var(--line)] bg-[var(--surface-card)] hover:border-blue-500 dark:hover:border-[#fd9c36] p-6 transition-colors cursor-pointer flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs font-mono text-slate-500 dark:text-[#9ca3af]">
                      <span>0{item.index.slice(-1)}</span>
                      <Icon className="w-4 h-4 text-blue-600 dark:text-cyan-400 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                    <h3 className="mt-3 font-display text-lg font-bold text-slate-950 dark:text-[#f4f1eb]">
                      {item.name}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-[#b4b0a8]">
                      {item.desc}
                    </p>
                  </div>
                  <div className="mt-5 pt-4 border-t border-[var(--line)] text-xs font-semibold text-blue-600 dark:text-[#fd9c36]">
                    Open →
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <SectionRule index="03" />

      {/* Section 03: Short FAQ */}
      <section id="faq" className="relative py-20 overflow-hidden bg-[var(--surface-subtle)]">
        <SchematicBackdrop variant="faq" />
        <div className="relative mx-auto max-w-[1320px] px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5">
            <div className="font-mono text-[11px] font-bold tracking-[0.14em] text-amber-600 dark:text-[#fd9c36]">
              FAQ
            </div>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-950 dark:text-[#f4f1eb] text-balance">
              Simple, real log analysis.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-[#b4b0a8]">
              Every chart and answer is built straight from the logs you upload.
            </p>
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-[var(--line)] bg-[var(--surface-card)] divide-y divide-[var(--line)]">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="p-5">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full text-left flex items-center justify-between gap-4 cursor-pointer"
                  >
                    <span className="font-display text-sm sm:text-base font-bold text-slate-950 dark:text-[#f4f1eb]">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 text-slate-500 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-[#b4b0a8]">
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <SectionRule index="04" />

      {/* Final CTA & Footer */}
      <section className="py-16">
        <div className="mx-auto max-w-[1320px] px-6">
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface-card)] p-8 lg:p-12 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
            <div className="max-w-xl">
              <h2 className="font-display text-2xl lg:text-3xl font-bold tracking-tight text-slate-950 dark:text-[#f4f1eb]">
                Ready to debug faster?
              </h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-[#b4b0a8]">
                Upload a log file or try a sample incident in seconds.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <MagneticButton
                type="button"
                onClick={() => onEnterWorkspace('log-studio')}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 dark:bg-[#fd9c36] dark:hover:bg-[#ffae57] px-6 py-3.5 text-sm font-bold text-white dark:text-[#08090c] cursor-pointer"
              >
                <Zap className="w-4 h-4" />
                <span>Analyze Logs Now</span>
              </MagneticButton>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-[var(--line)] py-8">
        <div className="mx-auto max-w-[1320px] px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-[#9ca3af]">
          <div className="flex items-center gap-3">
            <span className="font-display font-bold text-slate-900 dark:text-[#f4f1eb]">TRACEON</span>
            <span aria-hidden="true">·</span>
            <span>Log & Incident Analyzer</span>
          </div>
          <div className="flex items-center gap-6">
            <button type="button" onClick={() => onEnterWorkspace('command-center')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
              Overview
            </button>
            <button type="button" onClick={() => onEnterWorkspace('log-studio')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
              Upload Logs
            </button>
            <button type="button" onClick={() => onEnterWorkspace('ai-copilot')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
              AI Copilot
            </button>
            <span>© 2026 TRACEON</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
