import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

/* -------------------------------------------------------------------------- */
/* Architectural Section Divider Rule with Centered Index Node                */
/* -------------------------------------------------------------------------- */

export const SectionRule: React.FC<{ index: string }> = ({ index }) => (
  <div className="relative w-full border-b border-[var(--line)] h-7">
    <span
      aria-hidden="true"
      className="absolute left-1/2 -bottom-[14px] -translate-x-1/2 w-[29px] h-[29px] rounded-full border border-[var(--line)] bg-[var(--paper)] grid place-items-center font-mono text-[11px] font-semibold text-slate-600 dark:text-[#c1baad] z-10"
    >
      {index}
    </span>
  </div>
);

/* -------------------------------------------------------------------------- */
/* Masked Architectural Grid + Animated SVG Schematic Traces Backdrop         */
/* -------------------------------------------------------------------------- */

export const SchematicBackdrop: React.FC<{ variant?: 'hero' | 'faq' }> = ({
  variant = 'hero',
}) => {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {/* Masked architectural grid */}
      <div
        className="architectural-grid absolute inset-0 opacity-65 dark:opacity-55"
        style={{
          WebkitMaskImage:
            variant === 'hero'
              ? 'radial-gradient(75% 70% at 68% 42%, #000 10%, transparent 85%)'
              : 'radial-gradient(75% 70% at 24% 45%, #000 10%, transparent 85%)',
          maskImage:
            variant === 'hero'
              ? 'radial-gradient(75% 70% at 68% 42%, #000 10%, transparent 85%)'
              : 'radial-gradient(75% 70% at 24% 45%, #000 10%, transparent 85%)',
        }}
      />

      {/* Precision SVG circuit traces */}
      <svg
        viewBox="0 0 1200 620"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 w-full h-full opacity-45 dark:opacity-55"
      >
        <path
          d="M 40 110 H 320 L 380 170 H 780 L 840 110 H 1160"
          stroke="var(--line)"
          strokeWidth="1.25"
          pathLength={1}
          className="schematic-draw"
        />
        <path
          d="M 80 480 H 420 L 490 410 H 860 L 930 480 H 1140"
          stroke="var(--line)"
          strokeWidth="1.25"
          pathLength={1}
          className="schematic-draw"
        />
        <path
          d="M 620 40 V 170 M 960 110 V 320 L 1020 380 V 580"
          stroke="var(--line)"
          strokeWidth="1"
          pathLength={1}
          className="schematic-draw"
        />
        <circle cx="380" cy="170" r="4" fill="var(--accent-amber)" opacity="0.85" />
        <circle cx="840" cy="110" r="4" fill="var(--accent-cyan)" opacity="0.85" />
        <circle cx="490" cy="410" r="3.5" fill="var(--accent-cyan)" opacity="0.7" />
        <circle cx="930" cy="480" r="3.5" fill="var(--accent-amber)" opacity="0.7" />
      </svg>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Interactive Circuit-Interconnect Workflow Artboard                         */
/* -------------------------------------------------------------------------- */

export interface CircuitStage {
  step: string;
  label: string;
  title: string;
  metric: string;
  summary: string;
  traceOutput: string[];
}

interface CircuitPipelineProps {
  stages: CircuitStage[];
  activeIndex: number;
  onSelect: (idx: number) => void;
}

export const CircuitPipelineArtboard: React.FC<CircuitPipelineProps> = ({
  stages,
  activeIndex,
  onSelect,
}) => {
  const reducedMotion = useReducedMotion();
  const activeStage = stages[activeIndex] ?? stages[0];
  const progressRatio = stages.length > 1 ? activeIndex / (stages.length - 1) : 1;

  return (
    <div className="space-y-8">
      {/* Circuit Bus Artboard */}
      <div className="relative rounded-2xl border border-[var(--line)] bg-[var(--surface-card)] p-6 lg:p-8 overflow-hidden">
        {/* Horizontal SVG Interconnect Track (Desktop) */}
        <div className="hidden md:block relative h-12 mb-4">
          <svg
            viewBox="0 0 1000 48"
            preserveAspectRatio="none"
            className="w-full h-full"
          >
            <line
              x1="60"
              y1="24"
              x2="940"
              y2="24"
              stroke="var(--line)"
              strokeWidth="2"
            />
            <line
              x1="60"
              y1="24"
              x2={60 + 880 * progressRatio}
              y2="24"
              stroke="var(--accent-amber)"
              strokeWidth="2.5"
              style={{
                transition: reducedMotion ? 'none' : 'all 320ms cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-between px-[4%]">
            {stages.map((st, idx) => {
              const powered = idx <= activeIndex;
              const isCurrent = idx === activeIndex;
              return (
                <button
                  key={st.step}
                  type="button"
                  onClick={() => onSelect(idx)}
                  aria-label={`Select stage ${st.step}: ${st.title}`}
                  className={`relative w-10 h-10 rounded-full border font-mono text-xs font-bold transition-transform cursor-pointer flex items-center justify-center ${
                    isCurrent
                      ? 'scale-110 border-amber-500 bg-amber-500 text-slate-950 shadow-sm'
                      : powered
                      ? 'border-blue-500 dark:border-cyan-400 bg-[var(--paper)] text-blue-600 dark:text-cyan-400'
                      : 'border-[var(--line)] bg-[var(--paper)] text-slate-500 dark:text-slate-400 hover:border-slate-400'
                  }`}
                >
                  {st.step}
                </button>
              );
            })}
          </div>
        </div>

        {/* 4 Circuit Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {stages.map((st, idx) => {
            const isCurrent = idx === activeIndex;
            const powered = idx <= activeIndex;
            return (
              <button
                key={st.step}
                type="button"
                onClick={() => onSelect(idx)}
                className={`text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                  isCurrent
                    ? 'border-amber-500/70 bg-amber-50/50 dark:bg-amber-500/8'
                    : powered
                    ? 'border-[var(--line)] bg-[var(--surface-subtle)]'
                    : 'border-[var(--line)] hover:border-slate-400 dark:hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                  <span className={isCurrent ? 'text-amber-600 dark:text-[#fd9c36] font-bold' : 'text-slate-500 dark:text-slate-400'}>
                    STAGE {st.step}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">{st.label}</span>
                </div>
                <div className="mt-2 font-display text-sm font-bold text-slate-950 dark:text-[#f4f1eb]">
                  {st.title}
                </div>
                <div className="mt-1.5 font-mono text-[11px] text-blue-600 dark:text-cyan-400">
                  {st.metric}
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Stage Schematic Readout */}
        <motion.div
          key={activeStage.step}
          initial={reducedMotion ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="mt-6 pt-6 border-t border-[var(--line)] grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
        >
          <div className="lg:col-span-5">
            <div className="font-mono text-[11px] text-amber-600 dark:text-[#fd9c36] font-semibold">
              {activeStage.step} · {activeStage.label}
            </div>
            <h3 className="mt-1 font-display text-lg font-bold text-slate-950 dark:text-[#f4f1eb]">
              {activeStage.title}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-[#b4b0a8]">
              {activeStage.summary}
            </p>
          </div>
          <div className="lg:col-span-7 rounded-xl border border-[var(--line)] bg-[#0b0d12] text-slate-100 p-4 font-mono text-xs space-y-2">
            {activeStage.traceOutput.map((line, i) => (
              <div key={i} className="leading-relaxed text-slate-200">
                {line}
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </div>
  );
};
