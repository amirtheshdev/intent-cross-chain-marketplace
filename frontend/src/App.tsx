import { type ElementType, type ReactNode, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  Boxes,
  Check,
  ChevronDown,
  Clock3,
  Code2,
  Cpu,
  Crosshair,
  Database,
  GitBranch,
  Globe2,
  Layers3,
  LockKeyhole,
  Menu,
  Network,
  Pause,
  Play,
  Plus,
  Radar,
  RefreshCw,
  ShieldCheck,
  Siren,
  SlidersHorizontal,
  Terminal,
  Timer,
  TriangleAlert,
  WalletCards,
  X,
  Zap,
} from 'lucide-react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import { Route, Switch, useLocation, Router as WouterRouter } from 'wouter';

const queryClient = new QueryClient();

type IntentState = 'idle' | 'auction' | 'verifying' | 'settling' | 'settled' | 'failed';
type Scenario = 'nominal' | 'solver-fault' | 'proof-replay' | 'rpc-degradation';

type Bid = {
  id: string;
  name: string;
  initials: string;
  color: string;
  quote: string;
  time: string;
  bond: string;
  score: number;
  note: string;
};

const initialBids: Bid[] = [
  { id: 'northstar', name: 'Northstar Labs', initials: 'NL', color: '#5ccabd', quote: '0.0042 ETH', time: '1.8s', bond: '125%', score: 98, note: 'Best composite score · low latency' },
  { id: 'relayforge', name: 'Relay Forge', initials: 'RF', color: '#dcb45d', quote: '0.0039 ETH', time: '2.4s', bond: '110%', score: 95, note: 'Lowest fee · slower finality' },
  { id: 'meridian', name: 'Meridian One', initials: 'MO', color: '#8c9cf2', quote: '0.0046 ETH', time: '1.5s', bond: '140%', score: 94, note: 'Highest bond coverage' },
  { id: 'vector', name: 'Vector Settlement', initials: 'VS', color: '#dd837c', quote: '0.0044 ETH', time: '3.1s', bond: '120%', score: 89, note: 'Fast quote refresh' },
];

const baseEvents = [
  { time: '12:42:18.904', kind: 'INTENT_ACCEPTED', text: 'Intent ix_8f1c submitted to auction coordinator', tone: 'teal' },
  { time: '12:42:18.917', kind: 'BID_COMMITTED', text: '4 encrypted solver commitments received', tone: 'gold' },
  { time: '12:42:19.221', kind: 'BID_REVEALED', text: 'Reveal window closed · bids ranked by policy', tone: 'gold' },
  { time: '12:42:19.247', kind: 'WINNER_SELECTED', text: 'Northstar Labs selected · score 98 / 100', tone: 'teal' },
  { time: '12:42:19.403', kind: 'PROOF_REQUESTED', text: 'Settlement proof requested from witness set', tone: 'slate' },
  { time: '12:42:20.112', kind: 'ATTESTATION_SEEN', text: '3 of 3 attestations verified on destination', tone: 'teal' },
];

const pipeline = [
  { label: 'Intent', detail: 'Signed payload accepted', icon: Crosshair },
  { label: 'Auction', detail: '4 solvers committed', icon: GitBranch },
  { label: 'Verify', detail: 'Witness quorum reached', icon: ShieldCheck },
  { label: 'Settle', detail: 'Atomic outcome recorded', icon: Database },
];

const activitySeed = [
  ['12:42:20', 'ETH → Base', '0.84 ETH', 'settled'],
  ['12:42:19', 'Arbitrum → OP Mainnet', '12,480 USDC', 'verifying'],
  ['12:42:17', 'Solana → Ethereum', '4.2 SOL', 'auction'],
  ['12:42:14', 'Base → Arbitrum', '2,400 USDC', 'settled'],
  ['12:42:09', 'OP Mainnet → ETH', '0.19 ETH', 'settled'],
];

function IconLabel({ icon: Icon, children }: { icon: ElementType; children: ReactNode }) {
  return <span className="flex items-center gap-2"><Icon size={14} strokeWidth={1.7} />{children}</span>;
}

function StatusBadge({ state, label }: { state: string; label?: string }) {
  const tone = state === 'settled' || state === 'healthy' ? 'teal' : state === 'failed' || state === 'degraded' ? 'danger' : 'gold';
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-sm border px-2 py-1 text-[10px] font-bold uppercase tracking-[.12em] ${tone === 'teal' ? 'border-[#397e7c] bg-[#123337] text-[#75ded0]' : tone === 'danger' ? 'border-[#82413e] bg-[#351d23] text-[#ef9a8e]' : 'border-[#765f32] bg-[#332b1b] text-[#e3c675]'}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${tone === 'teal' ? 'bg-[#68d8c9]' : tone === 'danger' ? 'bg-[#e4766b]' : 'bg-[#dfb957]'}`} />
      {label ?? state}
    </span>
  );
}

function StatTile({ label, value, change, icon: Icon, tone = 'gold' }: { label: string; value: string; change: string; icon: ElementType; tone?: 'gold' | 'teal' }) {
  return (
    <div className="panel min-h-[116px] p-4">
      <div className="flex items-start justify-between">
        <span className="eyebrow">{label}</span>
        <span className={`rounded-sm p-1.5 ${tone === 'teal' ? 'bg-[#123337] text-[#6ed5c6]' : 'bg-[#332b1b] text-[#e3c675]'}`}><Icon size={15} /></span>
      </div>
      <div className="mt-4 flex items-end justify-between gap-2">
        <strong className="metric text-[28px] font-medium text-[#eff3f4]">{value}</strong>
        <span className={`mono mb-1 flex items-center text-[10px] ${tone === 'teal' ? 'text-[#67d0c2]' : 'text-[#dcb45d]'}`}><ArrowUpRight size={12} />{change}</span>
      </div>
    </div>
  );
}

function PipelineCard({ intentState, selectedStage, onSelect }: { intentState: IntentState; selectedStage: number; onSelect: (index: number) => void }) {
  const activeStage = intentState === 'idle' ? 0 : intentState === 'auction' ? 1 : intentState === 'verifying' ? 2 : intentState === 'settling' || intentState === 'settled' ? 3 : 2;
  return (
    <section className="panel overflow-hidden" id="pipeline">
      <div className="flex items-center justify-between border-b border-[#26303f] px-5 py-4">
        <div>
          <p className="eyebrow">03 / execution pipeline</p>
          <h2 className="display mt-1 text-lg font-semibold text-[#eaf0f1]">One intent. Four trust boundaries.</h2>
        </div>
        <StatusBadge state={intentState === 'failed' ? 'failed' : intentState === 'settled' ? 'settled' : 'live'} label={intentState === 'idle' ? 'standby' : intentState} />
      </div>
      <div className="grid gap-0 p-5 md:grid-cols-4">
        {pipeline.map((stage, index) => {
          const Icon = stage.icon;
          const isDone = index < activeStage || (intentState === 'settled' && index === 3);
          const isActive = index === activeStage && intentState !== 'settled';
          return (
            <button data-testid={`button-pipeline-stage-${stage.label.toLowerCase()}`} onClick={() => onSelect(index)} key={stage.label} className={`group relative border-b p-3 text-left transition-colors md:border-b-0 md:border-r md:last:border-r-0 ${selectedStage === index ? 'bg-[#202937]' : 'hover:bg-[#19222f]'} ${index === 0 ? 'rounded-t-sm md:rounded-l-sm md:rounded-tr-none' : ''}`}>
              <div className="flex items-center gap-3">
                <div className={`grid h-8 w-8 place-items-center rounded-full border ${isDone ? 'border-[#4caaa0] bg-[#123337] text-[#70d7ca]' : isActive ? 'border-[#dcb45d] bg-[#332b1b] text-[#e5c775]' : 'border-[#425064] text-[#748196]'}`}>
                  {isDone ? <Check size={14} /> : <Icon size={14} />}
                </div>
                <div><p className="text-[12px] font-bold text-[#e4eaf0]">{stage.label}</p><p className="mt-0.5 text-[10px] text-[#818da0]">{stage.detail}</p></div>
              </div>
              {index < pipeline.length - 1 && <div className={`absolute bottom-[-1px] left-11 right-[-1px] h-px md:bottom-auto md:left-auto md:right-[-1px] md:top-7 md:h-px md:w-3 ${isDone ? 'bg-[#4caaa0]' : 'bg-[#354154]'}`} />}
              {isActive && <span className="pulse absolute right-3 top-3 h-1.5 w-1.5 rounded-full bg-[#e4bc62]" />}
            </button>
          );
        })}
      </div>
      <div className="mx-5 mb-5 grid-bg rounded border border-[#293548] p-4">
        <div className="flex items-center justify-between">
          <p className="mono text-[10px] uppercase tracking-[.15em] text-[#7f8b9e]">selected boundary / {pipeline[selectedStage].label.toLowerCase()}</p>
          <span className="mono text-[10px] text-[#d6bd75]">ix_8f1c_7a92</span>
        </div>
        <div className="relative mt-5 h-[70px] overflow-hidden">
          <svg viewBox="0 0 700 70" preserveAspectRatio="none" className="h-full w-full opacity-80">
            <path d="M0 35 H700" stroke="#2d3b4e" strokeWidth="1" />
            <path d="M0 35 H700" stroke="#58cabc" strokeWidth="1" className="packet-path" opacity=".75" />
            <circle cx="12" cy="35" r="4" fill="#dfb85e" /><circle cx="688" cy="35" r="4" fill="#61d1c1" />
          </svg>
          <motion.div animate={{ x: ['0%', 'calc(100% - 22px)'] }} transition={{ duration: 2.2, repeat: Infinity, ease: 'linear' }} className="absolute left-2 top-[27px] h-4 w-5 rounded-sm border border-[#f2d487] bg-[#dcb45d] shadow-[0_0_18px_rgba(220,180,93,.35)]" />
          <div className="absolute inset-x-0 top-11 flex justify-between text-[10px] text-[#8591a3]"><span>source / ethereum</span><span>destination / base</span></div>
        </div>
      </div>
    </section>
  );
}

function AppShell() {
  const [section, setSection] = useState('overview');
  const [mobileNav, setMobileNav] = useState(false);
  const [intentState, setIntentState] = useState<IntentState>('idle');
  const [scenario, setScenario] = useState<Scenario>('nominal');
  const [bids, setBids] = useState(initialBids);
  const [selectedBid, setSelectedBid] = useState('northstar');
  const [selectedStage, setSelectedStage] = useState(1);
  const [showComposer, setShowComposer] = useState(false);
  const [showScenarioMenu, setShowScenarioMenu] = useState(false);
  const [showAllEvents, setShowAllEvents] = useState(false);
  const [paused, setPaused] = useState(false);
  const [intentAmount, setIntentAmount] = useState('12,480');
  const [eventPulse, setEventPulse] = useState(0);

  useEffect(() => {
    if (intentState !== 'auction' || paused) return;
    const timer = window.setInterval(() => setEventPulse((value) => value + 1), 1800);
    return () => window.clearInterval(timer);
  }, [intentState, paused]);

  const activeEvents = useMemo(() => {
    if (scenario === 'nominal') return baseEvents;
    const fault = scenario === 'solver-fault'
      ? { time: '12:42:20.319', kind: 'SOLVER_SLASHED', text: 'Vector Settlement missed response window · bond isolated', tone: 'red' }
      : scenario === 'proof-replay'
        ? { time: '12:42:20.319', kind: 'PROOF_REJECTED', text: 'Replay protection blocked duplicate attestation nonce', tone: 'red' }
        : { time: '12:42:20.319', kind: 'RPC_FAILOVER', text: 'Primary Base RPC degraded · quorum routed to fallback', tone: 'gold' };
    return [fault, ...baseEvents];
  }, [scenario]);

  const systemHealth = scenario === 'nominal' ? 'healthy' : scenario === 'rpc-degradation' ? 'degraded' : 'guarded';

  function jumpTo(target: string) {
    setSection(target);
    setMobileNav(false);
    document.getElementById(target)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function launchIntent() {
    setShowComposer(false);
    setIntentState('auction');
    setScenario('nominal');
    window.setTimeout(() => setIntentState('verifying'), 5600);
    window.setTimeout(() => setIntentState('settling'), 8400);
    window.setTimeout(() => setIntentState('settled'), 11000);
  }

  function triggerScenario(next: Scenario) {
    setScenario(next);
    setShowScenarioMenu(false);
    if (next === 'solver-fault' || next === 'proof-replay') setIntentState('failed');
    if (next === 'rpc-degradation') setIntentState('verifying');
  }

  function moveBid(id: string, direction: -1 | 1) {
    setBids((current) => {
      const from = current.findIndex((bid) => bid.id === id);
      const to = from + direction;
      if (from < 0 || to < 0 || to >= current.length) return current;
      const next = [...current];
      [next[from], next[to]] = [next[to], next[from]];
      return next;
    });
  }

  return (
    <div className="app-shell noise">
      <div className="scan-line" />
      <aside className={`sidebar ${mobileNav ? '!fixed !inset-y-0 !left-0 !flex !w-[238px]' : ''}`}>
        <div className="mb-10 flex items-center gap-3 px-2">
          <div className="brand-mark"><span /></div>
          <div className="brand-copy"><div className="display text-[17px] font-bold tracking-[.12em] text-[#edf1ec]">INTENTX</div><div className="mono mt-0.5 text-[9px] uppercase tracking-[.16em] text-[#7d899b]">protocol console</div></div>
        </div>
        <div className="mb-3 px-3 eyebrow">control plane</div>
        <nav className="space-y-1">
          {[
            ['overview', Radar, 'Overview'],
            ['auction', GitBranch, 'Live auction'],
            ['pipeline', Zap, 'Execution'],
            ['observability', Activity, 'Observability'],
          ].map(([id, Icon, label]) => (
            <button data-testid={`button-nav-${id}`} key={id as string} onClick={() => jumpTo(id as string)} className={`nav-item w-full ${section === id ? 'active' : ''}`}><Icon size={16} /><span className="nav-label">{label as string}</span></button>
          ))}
        </nav>
        <div className="mb-3 mt-9 px-3 eyebrow">system</div>
        <nav className="space-y-1">
          <button data-testid="button-nav-solvers" onClick={() => jumpTo('solvers')} className={`nav-item w-full ${section === 'solvers' ? 'active' : ''}`}><Cpu size={16} /><span className="nav-label">Solver economy</span></button>
          <button data-testid="button-nav-architecture" onClick={() => jumpTo('architecture')} className={`nav-item w-full ${section === 'architecture' ? 'active' : ''}`}><Layers3 size={16} /><span className="nav-label">Architecture</span></button>
        </nav>
        <div className="mt-auto border-t border-[#232d3b] pt-4">
          <div className="flex items-center gap-2 px-2"><div className="status-dot pulse" /><span className="sidebar-footer-copy text-[11px] text-[#a7b1bd]">All systems nominal</span></div>
          <div className="sidebar-footer-copy mono mt-2 px-2 text-[9px] text-[#647083]">cluster / intentx-prod-01</div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <button data-testid="button-mobile-menu" onClick={() => setMobileNav(!mobileNav)} className="mobile-menu btn-ghost mr-3 h-8 w-8 items-center justify-center"><Menu size={16} /></button>
          <div className="hidden items-center gap-2 sm:flex"><span className="eyebrow">environment</span><span className="rounded-sm border border-[#3b806f] bg-[#123337] px-2 py-1 mono text-[9px] uppercase tracking-[.15em] text-[#75d8c8]">production</span><span className="mx-2 h-4 w-px bg-[#2e3847]" /><span className="mono text-[10px] text-[#758195]">latency 148ms</span></div>
          <div className="flex items-center gap-3"><button data-testid="button-alerts" onClick={() => jumpTo('observability')} className="relative flex h-8 w-8 items-center justify-center rounded-sm border border-[#293445] text-[#8a96a7] hover:bg-[#1b2432]"><Bell size={15} /><span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#e1b85f]" /></button><button data-testid="button-operator" onClick={() => jumpTo('overview')} className="flex items-center gap-2 border-l border-[#293445] pl-3"><span className="grid h-7 w-7 place-items-center rounded-sm bg-[#263d42] mono text-[10px] text-[#7ad5c9]">OP</span><span className="hidden text-left sm:block"><span className="block text-[11px] font-bold text-[#dce4e7]">Operator</span><span className="mono block text-[9px] text-[#748195]">0x71…3c9a</span></span><ChevronDown size={13} className="text-[#738096]" /></button></div>
        </header>

        <div className="content-wrap">
          <section id="overview" className="mb-7 scroll-mt-24">
            <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
              <div>
                <div className="mb-3 flex items-center gap-2"><span className="status-dot" /><span className="eyebrow text-[#72cfc2]">network live · block 21,884,302</span></div>
                <h1 className="display hero-title max-w-3xl text-[54px] font-semibold leading-[.95] text-[#edf2f1]">Intent execution,<br /><span className="text-[#dcb45d]">under observation.</span></h1>
                <p className="mt-4 max-w-xl text-[14px] leading-6 text-[#8f9bac]">The command deck for a trust-minimized execution network. Every intent is auctioned, verified, and settled with a trace you can inspect.</p>
              </div>
              <div className="flex gap-2">
                <button data-testid="button-open-composer" onClick={() => setShowComposer(true)} className="btn-primary flex h-10 items-center gap-2 px-4"><Plus size={15} />Compose intent</button>
                <div className="relative">
                  <button data-testid="button-open-scenarios" onClick={() => setShowScenarioMenu(!showScenarioMenu)} className="btn-ghost flex h-10 items-center gap-2 px-3"><Siren size={14} />Run scenario<ChevronDown size={13} /></button>
                  <AnimatePresence>{showScenarioMenu && <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} className="panel absolute right-0 top-12 z-10 w-56 p-1.5">
                    <p className="eyebrow px-2 pb-1.5 pt-2">inject a condition</p>
                    {[
                      ['nominal', 'Return to nominal'],
                      ['solver-fault', 'Solver misses deadline'],
                      ['proof-replay', 'Replay attack attempt'],
                      ['rpc-degradation', 'Destination RPC degraded'],
                    ].map(([value, label]) => <button data-testid={`button-scenario-${value}`} key={value} onClick={() => triggerScenario(value as Scenario)} className="w-full rounded-sm px-2 py-2 text-left text-[11px] text-[#bcc7d2] hover:bg-[#222d3d]">{label}</button>)}
                  </motion.div>}</AnimatePresence>
                </div>
              </div>
            </div>
            <div className="mt-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <StatTile label="Intents settled / 24h" value="18,429" change="+12.8%" icon={Check} tone="teal" />
              <StatTile label="Settlement volume" value="$4.82m" change="+8.4%" icon={WalletCards} />
              <StatTile label="Median finality" value="18.4s" change="-2.1s" icon={Timer} tone="teal" />
              <StatTile label="Active solvers" value="27" change="+3 today" icon={Network} />
            </div>
          </section>

          <section id="auction" className="mb-5 scroll-mt-24">
            <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
              <div className="panel overflow-hidden">
                <div className="flex items-center justify-between border-b border-[#26303f] px-5 py-4">
                  <div><p className="eyebrow">01 / live intent auction</p><h2 className="display mt-1 text-lg font-semibold text-[#eaf0f1]">Cross-chain transfer request</h2></div>
                  <div className="flex items-center gap-2"><span className="mono hidden text-[10px] text-[#778397] md:inline">round 04 / 04</span><button data-testid="button-pause-auction" onClick={() => setPaused(!paused)} className="btn-ghost flex h-7 items-center gap-1.5 px-2.5 text-[10px]">{paused ? <Play size={12} /> : <Pause size={12} />}{paused ? 'Resume' : 'Pause'}</button></div>
                </div>
                <div className="grid gap-6 p-5 md:grid-cols-[.95fr_1.05fr]">
                  <div>
                    <div className="flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-sm border border-[#36475a] bg-[#192331] text-[#dcb45d]"><Globe2 size={19} /></div><div><p className="text-[13px] font-bold text-[#dfe6e9]">Arbitrum One <span className="px-1 text-[#606e81]">→</span> Base</p><p className="mono text-[10px] text-[#7e8a9c]">intent ix_8f1c_7a92</p></div></div>
                    <div className="mt-7"><span className="eyebrow">requested output</span><div className="mt-1 flex items-baseline gap-2"><strong className="metric text-[37px] font-medium text-[#f1f4ef]">{intentAmount}</strong><span className="text-[13px] text-[#9ba6b4]">USDC</span></div><p className="mt-1 text-[11px] text-[#7b8798]">recipient <span className="mono text-[#abb5c1]">0x2f7c…8c41</span></p></div>
                    <div className="mt-6 border-t border-[#293447] pt-4"><div className="mb-2 flex justify-between"><span className="eyebrow">auction window</span><span className="mono text-[10px] text-[#dcb45d]">{intentState === 'idle' ? 'ready' : intentState === 'settled' ? 'complete' : paused ? 'paused' : '00:01.84'}</span></div><div className="progress-track"><motion.div animate={{ width: intentState === 'idle' ? '0%' : intentState === 'settled' ? '100%' : paused ? '58%' : ['18%', '48%', '74%', '92%'] }} transition={{ duration: paused ? .3 : 1.8, repeat: intentState !== 'settled' && !paused ? Infinity : 0 }} className="progress-fill" /></div></div>
                    {intentState === 'failed' && <div className="mt-4 flex items-start gap-2 rounded border border-[#703c3e] bg-[#301d24] p-3 text-[11px] text-[#ef9d93]"><TriangleAlert size={14} className="mt-0.5 shrink-0" /><span>Execution halted by protocol guard. No funds moved; bond isolation is active.</span></div>}
                    {intentState === 'settled' && <div className="mt-4 flex items-start gap-2 rounded border border-[#397e7c] bg-[#123337] p-3 text-[11px] text-[#75ded0]"><Check size={14} className="mt-0.5 shrink-0" /><span>Settled atomically. Proof commitment anchored on Base block 19,283,441.</span></div>}
                  </div>
                  <div className="rounded border border-[#273244] bg-[#111923] p-3">
                    <div className="mb-3 flex items-center justify-between"><span className="eyebrow">solver commitments</span><span className="mono text-[10px] text-[#6fd1c4]">{bids.length} responding</span></div>
                    <div className="space-y-1.5">
                      {bids.map((bid, index) => <motion.div layout key={bid.id} className={`group rounded border p-2.5 ${selectedBid === bid.id ? 'border-[#c9a454] bg-[#28251d]' : 'border-[#283447] bg-[#171f2b]'}`}>
                        <div className="flex items-center gap-2.5">
                          <div className="flex flex-col gap-0.5 opacity-0 transition-opacity group-hover:opacity-100"><button data-testid={`button-bid-up-${bid.id}`} onClick={() => moveBid(bid.id, -1)} className="text-[#78869a] hover:text-[#e4c875]"><ArrowUpRight size={11} /></button><button data-testid={`button-bid-down-${bid.id}`} onClick={() => moveBid(bid.id, 1)} className="text-[#78869a] hover:text-[#e4c875]"><ArrowDownRight size={11} /></button></div>
                          <button data-testid={`button-select-bid-${bid.id}`} onClick={() => setSelectedBid(bid.id)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-sm text-[9px] font-bold text-[#101820]" style={{ backgroundColor: bid.color }}>{bid.initials}</span><span className="min-w-0 flex-1"><span className="block truncate text-[11px] font-bold text-[#dce5ea]">{bid.name}</span><span className="block truncate text-[9px] text-[#8490a0]">{bid.note}</span></span><span className="text-right"><span className="mono block text-[11px] text-[#e2c875]">{bid.quote}</span><span className="mono block text-[9px] text-[#7f8c9e]">{bid.time} · {bid.bond}</span></span></button>
                        </div>
                        {selectedBid === bid.id && <div className="mt-2 flex items-center justify-between border-t border-[#4e432d] pt-2"><span className="mono text-[9px] text-[#c1aa68]">composite score</span><span className="mono text-[10px] text-[#e6c774]">{bid.score} / 100 <span className="ml-1 text-[#758194]">rank {index + 1}</span></span></div>}
                      </motion.div>)}
                    </div>
                    <p className="mt-3 text-[10px] leading-4 text-[#6f7c8e]"><SlidersHorizontal size={11} className="mr-1 inline" />Drag-free ordering is intentional: operators can pin a bid to inspect policy tradeoffs.</p>
                  </div>
                </div>
              </div>
              <div className="panel flex flex-col" id="solvers">
                <div className="border-b border-[#26303f] px-5 py-4"><p className="eyebrow">solver economy</p><h2 className="display mt-1 text-lg font-semibold text-[#eaf0f1]">Capital at risk, in public.</h2></div>
                <div className="flex-1 p-5">
                  <div className="flex items-end justify-between"><div><p className="eyebrow">bonded capital</p><strong className="metric mt-1 block text-[32px] text-[#eef2ef]">$8.41m</strong></div><span className="text-[11px] text-[#66cfc1]">+4.7% <ArrowUpRight size={12} className="inline" /></span></div>
                  <div className="mt-6 space-y-4">
                    {[['Northstar Labs', '1.82m', 82, '#5ccabd'], ['Meridian One', '1.54m', 69, '#8c9cf2'], ['Relay Forge', '1.17m', 54, '#dcb45d'], ['Vector Settlement', '0.96m', 43, '#dd837c']].map(([name, amount, width, color]) => <div key={name as string}><div className="mb-1.5 flex justify-between text-[10px]"><span className="text-[#b3bec9]">{name as string}</span><span className="mono text-[#798699]">${amount as string}</span></div><div className="progress-track"><motion.div initial={{ width: 0 }} animate={{ width: `${width}%` }} transition={{ duration: .8, delay: .15 }} className="progress-fill" style={{ backgroundColor: color as string }} /></div></div>)}
                  </div>
                  <div className="mt-7 grid grid-cols-2 gap-2"><div className="rounded border border-[#293547] bg-[#151d2a] p-3"><p className="eyebrow">avg. solver fee</p><p className="mono mt-2 text-[15px] text-[#d7c078]">0.0041 ETH</p></div><div className="rounded border border-[#293547] bg-[#151d2a] p-3"><p className="eyebrow">slash events</p><p className="mono mt-2 text-[15px] text-[#78d2c3]">0.08%</p></div></div>
                </div>
              </div>
            </div>
          </section>

          <div className="mb-5 grid gap-5 xl:grid-cols-[1.45fr_.8fr]">
            <PipelineCard intentState={intentState} selectedStage={selectedStage} onSelect={setSelectedStage} />
            <section className="panel" id="architecture">
              <div className="border-b border-[#26303f] px-5 py-4"><p className="eyebrow">protocol anatomy</p><h2 className="display mt-1 text-lg font-semibold text-[#eaf0f1]">Auction. Verification. Settlement.</h2></div>
              <div className="space-y-3 p-5">
                {[
                  [GitBranch, 'Auction layer', 'Private commitments make price discovery adversarially fair.'],
                  [ShieldCheck, 'Verification layer', 'Witnesses attest to the same execution result.'],
                  [Database, 'Settlement layer', 'One canonical outcome. Reorg-aware and replay-safe.'],
                ].map(([Icon, title, detail], index) => {
                  const AnatomyIcon = Icon as ElementType;
                  return <div key={title as string} className="flex gap-3"><div className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-sm ${index === 1 ? 'bg-[#123337] text-[#68d5c8]' : 'bg-[#332b1b] text-[#dfbb63]'}`}><AnatomyIcon size={14} /></div><div><p className="text-[11px] font-bold text-[#dbe3e8]">{title as string}</p><p className="mt-1 text-[10px] leading-4 text-[#7d899b]">{detail as string}</p></div></div>;
                })}
                <div className="mt-5 rounded border border-dashed border-[#405066] bg-[#131b27] p-3"><div className="flex items-center gap-2 text-[#d9c174]"><LockKeyhole size={13} /><span className="mono text-[10px] uppercase tracking-[.12em]">trust boundary map</span></div><div className="mt-3 flex items-center justify-between text-[9px] text-[#7f8b9c]"><span>user intent</span><span className="h-px w-5 bg-[#526076]" /><span>solvers</span><span className="h-px w-5 bg-[#526076]" /><span>witness set</span></div></div>
              </div>
            </section>
          </div>

          <section id="observability" className="scroll-mt-24">
            <div className="mb-3 flex items-end justify-between"><div><p className="eyebrow">04 / observability stream</p><h2 className="display mt-1 text-2xl font-semibold text-[#eaf0f1]">Everything leaves a trace.</h2></div><button data-testid="button-refresh-events" onClick={() => setEventPulse((value) => value + 1)} className="btn-ghost flex h-8 items-center gap-2 px-3"><RefreshCw size={13} />Refresh stream</button></div>
            <div className="grid gap-5 lg:grid-cols-[1.25fr_.75fr]">
              <div className="panel overflow-hidden">
                <div className="flex items-center justify-between border-b border-[#26303f] px-5 py-3"><div className="flex items-center gap-2"><Activity size={14} className="text-[#6bd1c3]" /><span className="mono text-[10px] uppercase tracking-[.13em] text-[#a4b0bb]">protocol event log</span></div><span className="mono text-[9px] text-[#657287]">stream / tail -f</span></div>
                <div className="p-2">
                  <AnimatePresence initial={false}>{(showAllEvents ? activeEvents : activeEvents.slice(0, 5)).map((event, index) => <motion.div layout initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} key={`${event.kind}-${eventPulse}-${index}`} className="feed-row grid gap-2 px-3 py-3 sm:grid-cols-[92px_148px_1fr]"><span className="mono text-[9px] text-[#657287]">{event.time}</span><span className={`mono text-[9px] font-medium ${event.tone === 'teal' ? 'text-[#68d1c2]' : event.tone === 'red' ? 'text-[#e58980]' : event.tone === 'gold' ? 'text-[#dfbd69]' : 'text-[#99a7b8]'}`}>{event.kind}</span><span className="text-[10px] text-[#b3bec8]">{event.text}</span></motion.div>)}</AnimatePresence>
                </div>
                <button data-testid="button-toggle-events" onClick={() => setShowAllEvents(!showAllEvents)} className="w-full border-t border-[#26303f] py-2.5 text-center mono text-[9px] uppercase tracking-[.14em] text-[#8a96a6] hover:text-[#e0c16e]">{showAllEvents ? 'Collapse stream' : 'View full stream'}</button>
              </div>
              <div className="panel p-5">
                <div className="flex items-center justify-between"><div><p className="eyebrow">system posture</p><h3 className="display mt-1 text-[19px] font-semibold text-[#e9efef]">{systemHealth === 'healthy' ? 'Within operating envelope' : systemHealth === 'degraded' ? 'Failover in progress' : 'Guardrails engaged'}</h3></div><span className={`grid h-9 w-9 place-items-center rounded-full ${systemHealth === 'healthy' ? 'bg-[#123337] text-[#6bd3c4]' : systemHealth === 'degraded' ? 'bg-[#332b1b] text-[#e1b85f]' : 'bg-[#351d23] text-[#e48378]'}`}>{systemHealth === 'healthy' ? <ShieldCheck size={18} /> : <TriangleAlert size={18} />}</span></div>
                <div className="mt-6 space-y-3">{[['Coordinator', '99.99%', 'healthy'], ['Witness quorum', '3 / 3', 'healthy'], ['Destination RPC', scenario === 'rpc-degradation' ? 'degraded' : '148ms', scenario === 'rpc-degradation' ? 'degraded' : 'healthy'], ['Reorg buffer', '12 blocks', 'healthy']].map(([name, value, state]) => <div key={name} className="flex items-center justify-between border-b border-[#253042] pb-3 last:border-0 last:pb-0"><span className="text-[11px] text-[#929ead]">{name}</span><span className="flex items-center gap-2 mono text-[10px] text-[#dbe3e7]">{value}<StatusBadge state={state} /></span></div>)}</div>
                <div className="mt-6 rounded border border-[#293548] bg-[#131b27] p-3"><div className="flex items-center gap-2"><Terminal size={13} className="text-[#dcb45d]" /><span className="mono text-[10px] text-[#b8c3ce]">incident simulator</span></div><p className="mt-2 text-[10px] leading-4 text-[#7c8999]">Inject protocol conditions to see how execution stops safely.</p><button data-testid="button-open-simulator" onClick={() => setShowScenarioMenu(true)} className="mt-3 text-[10px] font-bold text-[#dcb45d] hover:text-[#f1d17e]">Open scenario controls <ArrowUpRight size={12} className="inline" /></button></div>
              </div>
            </div>
          </section>

          <section className="mt-8 grid gap-5 md:grid-cols-3">
            <div className="panel-soft p-4"><IconLabel icon={Boxes}><span className="text-[#b4c0ca]">Networks observed</span></IconLabel><div className="mt-4 flex items-baseline gap-2"><span className="metric text-3xl text-[#edf2ef]">14</span><span className="text-[10px] text-[#6e7b8d]">EVM + SVM domains</span></div><div className="mt-4 flex gap-1.5">{['ETH', 'ARB', 'BASE', 'OP', 'SOL'].map((network) => <span key={network} className="rounded border border-[#344154] px-1.5 py-1 mono text-[8px] text-[#8692a3]">{network}</span>)}</div></div>
            <div className="panel-soft p-4"><IconLabel icon={Clock3}><span className="text-[#b4c0ca]">Last protocol upgrade</span></IconLabel><p className="mt-4 mono text-[14px] text-[#e2c675]">v2.7.4 <span className="text-[10px] text-[#718095]">· 4d ago</span></p><p className="mt-2 text-[10px] text-[#798698]">Replay guards + witness rotation</p></div>
            <div className="panel-soft p-4"><IconLabel icon={Code2}><span className="text-[#b4c0ca]">Read the protocol</span></IconLabel><p className="mt-4 text-[11px] leading-4 text-[#9ca8b6]">Inspect the execution spec, policies, and event schemas.</p><button data-testid="button-open-docs" onClick={() => jumpTo('architecture')} className="mt-3 text-[10px] font-bold text-[#dcb45d]">Open documentation <ArrowUpRight size={12} className="inline" /></button></div>
          </section>

          <section className="mt-10 border-t border-[#26303f] pt-5">
            <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center"><div className="flex items-center gap-2"><div className="brand-mark scale-75"><span /></div><span className="display text-[13px] font-bold tracking-[.1em] text-[#c9d2d8]">INTENTX</span><span className="mono text-[9px] text-[#5f6d81]">command deck / v2.7.4</span></div><div className="flex gap-4 mono text-[9px] uppercase tracking-[.12em] text-[#667488]"><button data-testid="button-footer-status" onClick={() => jumpTo('overview')} className="hover:text-[#dcb45d]">Status</button><button data-testid="button-footer-spec" onClick={() => jumpTo('architecture')} className="hover:text-[#dcb45d]">Spec</button><button data-testid="button-footer-events" onClick={() => jumpTo('observability')} className="hover:text-[#dcb45d]">Events</button></div></div>
          </section>
        </div>
      </main>

      <AnimatePresence>
        {showComposer && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-30 flex items-center justify-center bg-[#070a0f]/75 p-4 backdrop-blur-sm">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }} className="panel w-full max-w-lg p-5">
            <div className="flex items-start justify-between"><div><p className="eyebrow">new execution request</p><h2 className="display mt-1 text-2xl font-semibold text-[#eef2ef]">Compose an intent</h2><p className="mt-2 text-[11px] text-[#7f8b9d]">The coordinator will open a sealed solver auction on launch.</p></div><button data-testid="button-close-composer" onClick={() => setShowComposer(false)} className="text-[#8390a2] hover:text-[#e5edf0]"><X size={17} /></button></div>
            <div className="mt-6 grid gap-4 sm:grid-cols-2"><label className="block"><span className="eyebrow">source domain</span><select data-testid="select-source-domain" className="mt-2 w-full rounded border border-[#354255] bg-[#131c29] px-3 py-2.5 text-[12px] text-[#d6dfe3] outline-none"><option>Arbitrum One</option><option>Ethereum</option><option>Optimism</option></select></label><label className="block"><span className="eyebrow">destination</span><select data-testid="select-destination-domain" className="mt-2 w-full rounded border border-[#354255] bg-[#131c29] px-3 py-2.5 text-[12px] text-[#d6dfe3] outline-none"><option>Base</option><option>Ethereum</option><option>Solana</option></select></label></div>
            <label className="mt-4 block"><span className="eyebrow">output amount / USDC</span><input data-testid="input-intent-amount" value={intentAmount} onChange={(event) => setIntentAmount(event.target.value)} className="mt-2 w-full rounded border border-[#354255] bg-[#131c29] px-3 py-2.5 mono text-[14px] text-[#e8c872] outline-none focus:border-[#d8b25e]" /></label>
            <div className="mt-5 rounded border border-[#293548] bg-[#131b27] p-3"><div className="flex items-center gap-2 text-[#d8be71]"><LockKeyhole size={13} /><span className="mono text-[10px] uppercase tracking-[.1em]">policy preview</span></div><p className="mt-2 text-[10px] leading-4 text-[#808c9d]">Requires 2/3 witness attestations, 12-block reorg buffer, and solver bond ≥ 110%.</p></div>
            <div className="mt-6 flex justify-end gap-2"><button data-testid="button-cancel-composer" onClick={() => setShowComposer(false)} className="btn-ghost h-9 px-3">Cancel</button><button data-testid="button-launch-intent" onClick={launchIntent} className="btn-primary flex h-9 items-center gap-2 px-4"><Zap size={14} />Launch to auction</button></div>
          </motion.div>
        </motion.div>}
      </AnimatePresence>
      {scenario !== 'nominal' && <div className={`fixed bottom-4 right-4 z-20 flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded border p-3 shadow-2xl ${scenario === 'rpc-degradation' ? 'border-[#705b35] bg-[#302919]' : 'border-[#703c3e] bg-[#301d24]'}`}><div className={`${scenario === 'rpc-degradation' ? 'text-[#dfbd69]' : 'text-[#eb8c82]'}`}><Siren size={16} /></div><div><p className={`text-[11px] font-bold ${scenario === 'rpc-degradation' ? 'text-[#e3c676]' : 'text-[#ef9d93]'}`}>{scenario === 'rpc-degradation' ? 'Failover active' : 'Guardrail event detected'}</p><p className="mt-0.5 text-[10px] text-[#9a8b81]">{scenario === 'solver-fault' ? 'Solver bond isolated; auction remains safe.' : scenario === 'proof-replay' ? 'Duplicate proof rejected before settlement.' : 'Routing around degraded destination RPC.'}</p></div><button data-testid="button-dismiss-scenario" onClick={() => { setScenario('nominal'); setIntentState('idle'); }} className="ml-2 text-[#8995a6] hover:text-white"><X size={14} /></button></div>}
    </div>
  );
}

function Router() {
  return (
    <ErrorBoundary resetKey={useLocation()[0]}>
      <Switch><Route path="/" component={AppShell} /><Route component={NotFound} /></Switch>
    </ErrorBoundary>
  );
}

function App() {
  return <QueryClientProvider client={queryClient}><TooltipProvider><WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}><Router /></WouterRouter><Toaster /></TooltipProvider></QueryClientProvider>;
}

export default App;