import { useRef, useState, type PointerEvent } from 'react';
import { Link } from 'react-router-dom';
import { MenuDrawer } from './Navbar.js';

interface Milestone {
  year: string;
  word: string;
  eyebrow: string;
  heading: string;
  copy: string;
  scale: number;
  shiftY: number;
}

const MILESTONES: Milestone[] = [
  {
    year: '1984',
    word: 'ADA',
    eyebrow: 'Ministry of Defence · DRDO',
    heading: 'BUILT IN BENGALURU',
    copy: 'Established under the Department of Defence R&D as the nodal agency for India’s indigenous combat aircraft programme.',
    scale: 1,
    shiftY: 0,
  },
  {
    year: '2001',
    word: 'TEJAS',
    eyebrow: 'LCA Technology Demonstrator',
    heading: 'FIRST INDIGENOUS FLIGHT',
    copy: 'On 4 January 2001, TD-1 took off from Bengaluru — marking India’s entry into compound-delta, digital fly-by-wire fighter design.',
    scale: 1.045,
    shiftY: -8,
  },
  {
    year: '2016',
    word: 'LCA',
    eyebrow: 'Indian Air Force Induction',
    heading: 'OPERATIONAL SERVICE',
    copy: 'No. 45 Squadron inducted the LCA Tejas into frontline service, designed and flight-tested in Bengaluru.',
    scale: 1.03,
    shiftY: 4,
  },
  {
    year: 'Ongoing',
    word: 'TEJAS',
    eyebrow: 'Internship & Project Training',
    heading: 'TRAIN WITH ADA SCIENTISTS',
    copy: 'Referral-based undergraduate and postgraduate project training across ADA’s Technology and Project Directorates.',
    scale: 1,
    shiftY: 0,
  },
];

interface JetPoint {
  id: string;
  label: string;
  directorate: string;
  detail: string;
  left: string;
  top: string;
}

const JET_POINTS: JetPoint[] = [
  {
    id: 'radar',
    label: 'Nose Radome',
    directorate: 'Avionics & Weapon Systems',
    detail: 'Mission avionics, radar, sensors and weapon integration.',
    left: '50%',
    top: '76%',
  },
  {
    id: 'cockpit',
    label: 'Cockpit & Control',
    directorate: 'Integrated Flight Control System',
    detail: 'Displays, mission computing and fly-by-wire flight control.',
    left: '50%',
    top: '51%',
  },
  {
    id: 'wing',
    label: 'Delta Wing',
    directorate: 'Aerodynamics & Performance',
    detail: 'Compound-delta aerodynamics, CFD and wind-tunnel analysis.',
    left: '26%',
    top: '58%',
  },
  {
    id: 'intake',
    label: 'Air Intake',
    directorate: 'Propulsion Systems',
    detail: 'Intake compatibility and combat-aircraft propulsion integration.',
    left: '41%',
    top: '72%',
  },
  {
    id: 'fin',
    label: 'Vertical Fin',
    directorate: 'Air Frame & Materials',
    detail: 'Composite airframe structures and aerospace materials technology.',
    left: '50%',
    top: '18%',
  },
];

type ProgrammeKey = 'UG' | 'PG';

const PROGRAMMES: Record<ProgrammeKey, { title: string; duration: string; seats: number; rule: string }> = {
  UG: {
    title: 'B.E. / B.Tech (Undergraduate)',
    duration: '12 to 20 weeks (maximum)',
    seats: 50,
    rule: 'Indian citizens after completing the 4th or 6th semester.',
  },
  PG: {
    title: 'M.E. / M.Tech (Postgraduate)',
    duration: '6 to 12 months',
    seats: 25,
    rule: 'Indian citizens in the 3rd or 4th semester of project work.',
  },
};

const REQUIRED_DOCS: [string, string][] = [
  ['College recommendation letter (signed & sealed by Principal / HOD)', 'PDF'],
  ['Passport-size photograph', 'JPG'],
  ['Marksheets of all completed semesters', 'PDF'],
  ['Copy of latest Aadhaar card (encrypted; stored masked)', 'PDF'],
  ['College ID card copy', 'PDF'],
];

const STAGES: { no: string; title: string; actor: string; detail: string }[] = [
  { no: '01', title: 'Referral code redeemed', actor: 'Applicant', detail: 'Enter your one-time code and confirm your email address with a one-time passcode.' },
  { no: '02', title: 'Application submitted', actor: 'Applicant', detail: 'Complete the form, upload the five required documents and submit.' },
  { no: '03', title: 'HR screening', actor: 'Admin & HR', detail: 'Eligibility and the signed college letter are verified. Corrections may be requested.' },
  { no: '04', title: 'Committee review', actor: 'Selection Committee', detail: 'A committee constituted by the Director (Admin & HR) reviews qualifying packets.' },
  { no: '05', title: 'Approval & offer', actor: 'Director (Admin & HR)', detail: 'Decision recorded, training period fixed and offer letter issued.' },
  { no: '06', title: 'Reporting day', actor: 'Security Office', detail: 'Report with Police Clearance Certificate, photo ID and countersigned undertaking.' },
  { no: '07', title: 'Training in progress', actor: 'ADA Guide', detail: 'Work under an ADA scientist (9:00 am – 5:00 pm). 100% attendance is required.' },
  { no: '08', title: 'Completion & clearance', actor: 'Guide & Directorate', detail: 'Return all material, submit a report copy and obtain guide clearance.' },
  { no: '09', title: 'Certificate issued', actor: 'Admin & HR', detail: 'Serialized certificate downloadable in your account and verifiable publicly by QR.' },
];

const DIVISION_GROUPS: { group: string; items: [string, string][] }[] = [
  {
    group: 'Technology Directorates',
    items: [
      ['Avionics & Weapon Systems', 'Mission avionics, sensors and weapon integration.'],
      ['Propulsion Systems', 'Engines and propulsion for combat aircraft.'],
      ['General Systems', 'Hydraulics, fuel and environmental control systems.'],
      ['Control Laws', 'Flight control laws and their design.'],
      ['Air Frame', 'Airframe structures design and development.'],
      ['Advanced Technology Development', 'Future technologies for next-generation aircraft.'],
      ['Information & Computing Technology', 'Software, simulation and computing systems.'],
      ['Aerodynamics & Performance', 'Aerodynamic design, wind-tunnel work and performance.'],
      ['Independent Verification & Validation', 'Independent testing and validation of systems.'],
      ['Quality Assurance & System Effectiveness', 'Quality, reliability and system effectiveness.'],
      ['Product Support & Productionisation', 'Production support for inducted aircraft.'],
      ['Aircraft Health Management & Instrumentation', 'Health monitoring and instrumentation systems.'],
      ['Integrated Flight Control System', 'Integrated flight control system development.'],
      ['Materials Technology', 'Aerospace materials and processes.'],
      ['Vigilance & Cyber Security', 'Vigilance and cyber security.'],
    ],
  },
  {
    group: 'Project Directorates',
    items: [
      ['LCA Tejas', 'Design and development of the Light Combat Aircraft.'],
      ['LCA Air Force Mk2', 'Mk2 variant for the Indian Air Force.'],
      ['Naval Combat Aircraft', 'Carrier-based combat aircraft programme.'],
      ['Advanced Medium Combat Aircraft', 'Stealth combat aircraft programme (AMCA).'],
      ['Flight Test', 'Flight testing of ADA-developed aircraft.'],
    ],
  },
];

const FAQS = [
  {
    q: 'How do I get a code to apply?',
    a: 'There is no open registration. You need a code issued by an ADA or DRDO employee, or sent by Admin & HR after your Principal / HOD sends a recommendation letter to the Director (Admin & HR), ADA, Bengaluru.',
  },
  {
    q: 'Who is eligible?',
    a: 'Indian citizens pursuing B.E./B.Tech (after the 4th or 6th semester, 12–20 weeks) or M.E./M.Tech (3rd or 4th semester, 6–12 months). Concurrent capacity is 50 UG and 25 PG trainees. Preference is given to children of ADA employees.',
  },
  {
    q: 'Is there a stipend or a fee?',
    a: 'Neither. Accommodation, food and travel are the student’s own responsibility. The Apprentices Act 1961 does not apply.',
  },
  {
    q: 'What is required on reporting day?',
    a: 'A Police Clearance Certificate (PCC), a valid photo ID, and the undertaking signed by you and countersigned by your Principal / HOD with the college seal. Mobile phones, laptops and USB drives are not permitted inside ADA.',
  },
  {
    q: 'How is Aadhaar data handled?',
    a: 'Only the first two and last four digits are stored and masked on every screen and document (for example, 48XXXXXX4821). Uploaded Aadhaar copies are encrypted at rest.',
  },
];

export const LandingPage = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [milestoneIdx, setMilestoneIdx] = useState(3);
  const [inspectMode, setInspectMode] = useState(false);
  const [activePointId, setActivePointId] = useState<string>(JET_POINTS[0]!.id);
  const [programme, setProgramme] = useState<ProgrammeKey>('UG');
  const [activeStage, setActiveStage] = useState(0);
  const [activeGroup, setActiveGroup] = useState(0);
  const [dirSearch, setDirSearch] = useState('');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const heroRef = useRef<HTMLElement>(null);
  const bgRef = useRef<HTMLImageElement>(null);
  const wordRef = useRef<HTMLDivElement>(null);
  const jetWrapRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const curRef = useRef({ x: 0, y: 0 });
  const tgtRef = useRef({ x: 0, y: 0 });

  const milestone = MILESTONES[milestoneIdx]!;
  const activePoint = JET_POINTS.find((p) => p.id === activePointId) ?? JET_POINTS[0]!;
  const prog = PROGRAMMES[programme];
  const stage = STAGES[activeStage]!;

  const filteredDirectorates = DIVISION_GROUPS[activeGroup]!.items.filter(([name, detail]) => {
    const q = dirSearch.trim().toLowerCase();
    return !q || name.toLowerCase().includes(q) || detail.toLowerCase().includes(q);
  });

  // Smooth 60fps layered parallax — zero React re-renders during pointer move
  const startParallax = () => {
    if (rafRef.current !== null) return;
    const step = () => {
      const c = curRef.current;
      const t = tgtRef.current;
      c.x += (t.x - c.x) * 0.1;
      c.y += (t.y - c.y) * 0.1;

      if (bgRef.current) {
        bgRef.current.style.transform = `scale(1.06) translate3d(${(-c.x * 16).toFixed(1)}px, ${(-c.y * 10).toFixed(1)}px, 0)`;
      }
      if (wordRef.current) {
        wordRef.current.style.transform = `translate3d(${(c.x * 14).toFixed(1)}px, ${(c.y * 8).toFixed(1)}px, 0)`;
      }
      if (jetWrapRef.current) {
        jetWrapRef.current.style.transform = `perspective(1200px) translate3d(${(c.x * 26).toFixed(1)}px, ${(c.y * 16).toFixed(1)}px, 0) rotateY(${(c.x * 7).toFixed(2)}deg) rotateX(${(-c.y * 5).toFixed(2)}deg)`;
      }

      if (Math.abs(t.x - c.x) > 0.002 || Math.abs(t.y - c.y) > 0.002) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = null;
      }
    };
    rafRef.current = requestAnimationFrame(step);
  };

  const handlePointerMove = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType === 'touch' || !heroRef.current) return;
    const rect = heroRef.current.getBoundingClientRect();
    tgtRef.current = {
      x: (e.clientX - rect.left) / rect.width - 0.5,
      y: (e.clientY - rect.top) / rect.height - 0.5,
    };
    startParallax();
  };

  const handlePointerLeave = () => {
    tgtRef.current = { x: 0, y: 0 };
    startParallax();
  };

  return (
    <div className="min-h-screen bg-[#111214] text-[#f4f3ef] font-sans selection:bg-[#c8a874] selection:text-[#111214]">
      {/* FULL-VIEWPORT EDITORIAL HERO */}
      <section
        ref={heroRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className="relative flex min-h-[100svh] w-full flex-col justify-between overflow-hidden bg-[#141517] text-[#f4f3ef]"
      >
        {/* Layer 1: Himalayan dawn backdrop photograph */}
        <img
          ref={bgRef}
          src="/brand/hero-mountains.jpg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full scale-[1.06] object-cover object-center will-change-transform"
        />
        {/* Subtle warm-charcoal atmospheric gradient into the page */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#111214]/55 via-[#111214]/15 to-[#111214]"
        />

        {/* Minimal Floating Header — Track lives inside Menu only */}
        <header className="relative z-30 mx-auto flex h-24 w-full max-w-[1440px] items-center justify-between px-6 lg:px-12">
          <Link to="/" className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <img
                src="/brand/ada-logo.png"
                alt="Aeronautical Development Agency"
                className="h-11 w-11 rounded-full bg-white/95 p-0.5 object-contain shadow-sm"
              />
              <img
                src="/brand/drdo-logo.png"
                alt="DRDO"
                className="h-11 w-11 rounded-full bg-white/95 p-0.5 object-contain shadow-sm"
              />
            </div>
            <div className="hidden sm:block leading-tight drop-shadow">
              <div className="text-sm font-semibold tracking-wide text-white">
                Aeronautical Development Agency
              </div>
              <div className="text-[11px] uppercase tracking-[0.18em] text-white/75">
                Ministry of Defence · India
              </div>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open navigation menu"
            className="inline-flex items-center gap-2.5 rounded-full border border-white/40 bg-black/20 px-5 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-white backdrop-blur-sm transition hover:border-white hover:bg-white hover:text-[#111214] cursor-pointer"
          >
            <span>Menu</span>
            <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
        </header>

        {/* Center Depth Composition: Giant Word behind Photorealistic LCA Tejas */}
        <div className="relative z-10 mx-auto flex w-full max-w-[1440px] flex-1 flex-col items-center justify-center px-4 py-6">
          {/* Layer 2: Monumental Display Word */}
          <div
            ref={wordRef}
            className="pointer-events-none select-none text-center will-change-transform"
          >
            <div className="mb-1 text-[11px] font-medium uppercase tracking-[0.55em] text-white/85 sm:text-xs md:tracking-[0.65em]">
              {milestone.eyebrow}
            </div>
            <div
              key={milestone.word}
              className="font-display animate-hero-fade text-[clamp(5.5rem,21vw,17.5rem)] font-extrabold leading-[0.82] tracking-[-0.02em] text-white/95 drop-shadow-[0_12px_40px_rgba(11,26,47,0.35)]"
            >
              {milestone.word}
            </div>
          </div>

          {/* Layer 3: Real Transparent LCA Tejas Cutout overlapping the typography */}
          <div
            ref={jetWrapRef}
            className="relative z-20 -mt-[14vw] w-full max-w-[940px] will-change-transform sm:-mt-[12vw] lg:-mt-[168px]"
          >
            <div
              className="relative transition-transform duration-700 ease-out"
              style={{
                transform: `scale(${milestone.scale}) translateY(${milestone.shiftY}px)`,
              }}
            >
              <img
                src="/brand/hero-tejas.png"
                alt="Indian Light Combat Aircraft Tejas"
                draggable={false}
                className="mx-auto h-auto w-full select-none drop-shadow-[0_36px_42px_rgba(7,16,30,0.62)]"
              />

              {/* Subtle Interactive Callout Markers (only shown when Inspect is toggled) */}
              {inspectMode &&
                JET_POINTS.map((pt) => {
                  const selected = pt.id === activePoint.id;
                  return (
                    <button
                      key={pt.id}
                      type="button"
                      onClick={() => setActivePointId(pt.id)}
                      aria-label={`Inspect ${pt.label} — ${pt.directorate}`}
                      aria-pressed={selected}
                      style={{ left: pt.left, top: pt.top }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full border-2 transition cursor-pointer ${
                        selected
                          ? 'scale-110 border-white bg-[#c8a874] text-white shadow-[0_0_0_6px_rgba(200,168,116,0.28)]'
                          : 'border-white/90 bg-[#111214]/80 text-white hover:scale-110 hover:bg-[#c8a874]'
                      }`}
                    >
                      <span className="h-2 w-2 rounded-full bg-white" />
                    </button>
                  );
                })}
            </div>
          </div>

          {/* Quiet Inspector Bar — appears cleanly below aircraft only when Inspect is active */}
          {inspectMode && (
            <div
              key={activePoint.id}
              className="animate-hero-fade relative z-30 mt-3 flex w-full max-w-2xl flex-wrap items-center justify-between gap-4 rounded border border-white/20 bg-[#111214]/85 px-5 py-3.5 text-left backdrop-blur-md"
            >
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#c8a874]">
                  {activePoint.label} · {activePoint.directorate}
                </p>
                <p className="mt-0.5 text-sm text-white/90">{activePoint.detail}</p>
              </div>
              <button
                type="button"
                onClick={() => setInspectMode(false)}
                className="text-xs font-medium text-white/70 underline hover:text-white cursor-pointer"
              >
                Hide
              </button>
            </div>
          )}
        </div>

        {/* Bottom Editorial Rail */}
        <div className="relative z-30 mx-auto grid w-full max-w-[1440px] grid-cols-1 items-end gap-8 px-6 pb-9 lg:grid-cols-12 lg:px-12 lg:pb-11">
          {/* Bottom-Left: Caption + Primary Portal Actions */}
          <div key={milestone.year} className="animate-hero-fade lg:col-span-5">
            <p className="text-xs font-medium text-[#c8a874]">{milestone.year} · LCA Tejas Programme</p>
            <h1 className="font-display mt-1 text-2xl font-bold uppercase tracking-[0.04em] text-white sm:text-3xl">
              {milestone.heading}
            </h1>
            <p className="mt-1.5 max-w-md text-[13px] leading-relaxed text-white/80">
              {milestone.copy}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Link
                to="/login"
                className="inline-flex items-center justify-center rounded bg-[#f4f3ef] px-5 py-2.5 text-xs font-bold uppercase tracking-[0.14em] text-[#111214] transition hover:bg-[#e6cfa8]"
              >
                Redeem Code &amp; Apply
              </Link>
              <Link
                to="/status-check"
                className="inline-flex items-center justify-center rounded border border-white/45 bg-transparent px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-white transition hover:border-white hover:bg-white/10"
              >
                Track Application
              </Link>
            </div>
          </div>

          {/* Bottom-Center: Minimal Scroll Cue */}
          <div className="hidden justify-center lg:col-span-2 lg:flex">
            <a
              href="#programme"
              aria-label="Scroll to programme details"
              className="group flex flex-col items-center gap-2 text-white/75 transition hover:text-white"
            >
              <span className="flex h-11 w-6 items-start justify-center rounded-full border border-white/50 pt-2">
                <span className="animate-scroll-tick h-2.5 w-0.5 rounded-full bg-white" />
              </span>
              <span className="text-[11px] font-medium tracking-[0.16em]">Scroll</span>
            </a>
          </div>

          {/* Bottom-Right: Interactive Milestone Timeline + Inspect Trigger */}
          <div className="flex flex-col items-start gap-3 lg:col-span-5 lg:items-end">
            <button
              type="button"
              onClick={() => setInspectMode((v) => !v)}
              aria-pressed={inspectMode}
              className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] transition cursor-pointer ${
                inspectMode
                  ? 'border-[#c8a874] bg-[#c8a874] text-[#111214]'
                  : 'border-white/30 bg-black/25 text-[#f4f3ef] hover:border-white hover:bg-white/20'
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${inspectMode ? 'bg-[#c8a874]' : 'bg-white'}`} />
              {inspectMode ? 'Hide Aircraft Markers' : 'Inspect Aircraft'}
            </button>

            <div className="w-full max-w-sm" role="tablist" aria-label="ADA Programme Milestones">
              <div className="relative flex items-center justify-between pt-2">
                <div aria-hidden="true" className="absolute left-2 right-2 top-[13px] h-px bg-white/35" />
                <div
                  aria-hidden="true"
                  className="absolute left-2 top-[13px] h-px bg-[#c8a874] transition-all duration-500"
                  style={{ width: `calc(${(milestoneIdx / (MILESTONES.length - 1)) * 100}% - 16px)` }}
                />
                {MILESTONES.map((m, idx) => {
                  const active = idx === milestoneIdx;
                  return (
                    <button
                      key={m.year}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setMilestoneIdx(idx)}
                      className="relative z-10 flex flex-col items-center gap-2 cursor-pointer"
                    >
                      <span
                        className={`h-2.5 w-2.5 rounded-full border transition-all ${
                          active
                            ? 'scale-125 border-[#c8a874] bg-[#c8a874] shadow-[0_0_0_4px_rgba(200,168,116,0.22)]'
                            : 'border-white/70 bg-[#111214] hover:border-[#c8a874]'
                        }`}
                      />
                      <span
                        className={`mono num text-[11px] transition ${
                          active ? 'font-bold text-white' : 'text-white/65 hover:text-white'
                        }`}
                      >
                        {m.year}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 1: PROGRAMME & ELIGIBILITY */}
      <section id="programme" className="border-t border-white/10 bg-[#111214] py-20 lg:py-24">
        <div className="mx-auto grid max-w-6xl gap-12 px-6 lg:grid-cols-12 lg:px-10">
          <div className="lg:col-span-5">
            <p className="mono text-[11px] uppercase tracking-[0.2em] text-[#c8a874]">
              Ref. ADA/ADM/EST/0267/4/S.Trng: 2025
            </p>
            <h2 className="font-display mt-2 text-3xl font-bold uppercase tracking-[0.02em] text-white sm:text-4xl">
              Internship &amp; Project Training
            </h2>
            <p className="mt-4 text-[15px] leading-relaxed text-neutral-300">
              Aeronautical Development Agency, Bengaluru invites applications from Indian engineering
              students for project work under ADA scientists. Entry is referral-only: a valid code
              from an ADA or DRDO employee (or issued after receipt of a college recommendation
              letter) opens the online form.
            </p>
            <div className="mt-8 grid grid-cols-2 gap-6 border-t border-white/12 pt-6">
              <div>
                <div className="mono num text-2xl font-bold text-white">75</div>
                <div className="mt-0.5 text-xs text-neutral-400">Trainees at any time (50 UG · 25 PG)</div>
              </div>
              <div>
                <div className="mono num text-2xl font-bold text-white">₹0</div>
                <div className="mt-0.5 text-xs text-neutral-400">No fee charged · No stipend paid</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="flex items-center gap-6 border-b border-white/15" role="tablist" aria-label="Programme level">
              {(['UG', 'PG'] as ProgrammeKey[]).map((key) => {
                const active = programme === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setProgramme(key)}
                    className={`-mb-px border-b-2 pb-3 text-xs font-semibold uppercase tracking-[0.14em] transition cursor-pointer ${
                      active
                        ? 'border-[#c8a874] text-[#f4f3ef]'
                        : 'border-transparent text-neutral-400 hover:text-white'
                    }`}
                  >
                    {key === 'UG' ? 'B.E. / B.Tech (UG)' : 'M.E. / M.Tech (PG)'}
                  </button>
                );
              })}
            </div>

            <div key={programme} className="animate-hero-fade mt-6">
              <div className="grid grid-cols-1 gap-4 border-b border-white/10 pb-6 sm:grid-cols-3">
                <div>
                  <div className="text-[11px] uppercase tracking-[0.14em] text-neutral-400">Programme</div>
                  <div className="mt-1 text-sm font-semibold text-white">{prog.title}</div>
                </div>
                <div>
                  <div className="text-[11px] uppercase tracking-[0.14em] text-neutral-400">Duration</div>
                  <div className="mt-1 mono text-sm font-semibold text-white">{prog.duration}</div>
                </div>
                <div>
                  <div className="text-[11px] uppercase tracking-[0.14em] text-neutral-400">Concurrent places</div>
                  <div className="mt-1 mono num text-sm font-semibold text-white">{prog.seats}</div>
                </div>
              </div>
              <p className="mt-4 text-sm text-neutral-300">{prog.rule}</p>

              <h3 className="mt-7 text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-400">
                Documents uploaded in the application
              </h3>
              <ul className="mt-3 divide-y divide-white/10 border-y border-white/10">
                {REQUIRED_DOCS.map(([name, fmt]) => (
                  <li key={name} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                    <span className="text-neutral-200">{name}</span>
                    <span className="mono shrink-0 text-[11px] font-semibold text-[#c8a874]">{fmt}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-5 flex flex-wrap gap-6 text-xs font-semibold uppercase tracking-[0.12em]">
                <Link to="/guidelines" className="text-white hover:underline">
                  Read complete guidelines &rarr;
                </Link>
                <Link to="/downloads" className="text-neutral-400 hover:text-white hover:underline">
                  Forms &amp; documents &rarr;
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: 9-STAGE APPLICATION PROCESS */}
      <section id="process" className="border-t border-white/10 bg-[#17191d] py-20">
        <div className="mx-auto max-w-6xl px-6 lg:px-10">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <h2 className="font-display text-3xl font-bold uppercase tracking-[0.02em] text-white sm:text-4xl">
              From referral to certificate
            </h2>
            <p className="text-xs text-neutral-400">Select a stage to view who acts and what is required.</p>
          </div>

          <div className="mt-10 grid grid-cols-3 border-t border-white/15 sm:grid-cols-5 lg:grid-cols-9">
            {STAGES.map((s, idx) => {
              const active = idx === activeStage;
              return (
                <button
                  key={s.no}
                  type="button"
                  onClick={() => setActiveStage(idx)}
                  aria-pressed={active}
                  className={`border-b py-4 pr-3 text-left transition cursor-pointer ${
                    active
                      ? 'border-b-2 border-[#c8a874] text-[#f4f3ef]'
                      : 'border-white/12 text-neutral-400 hover:text-neutral-200'
                  }`}
                >
                  <span className={`mono block text-xs font-bold ${active ? 'text-[#c8a874]' : 'text-neutral-500'}`}>
                    {s.no}
                  </span>
                  <span className="mt-1 block text-xs font-medium leading-snug">{s.title}</span>
                </button>
              );
            })}
          </div>

          <div
            key={stage.no}
            className="animate-hero-fade mt-8 flex flex-col justify-between gap-6 sm:flex-row sm:items-end"
          >
            <div className="max-w-2xl">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="mono font-bold text-[#c8a874]">Stage {stage.no} / 09</span>
                <span className="text-white/25">|</span>
                <span className="font-medium text-neutral-400">{stage.actor}</span>
              </div>
              <h3 className="mt-1.5 text-xl font-bold text-white">{stage.title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-neutral-300">{stage.detail}</p>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                disabled={activeStage === 0}
                onClick={() => setActiveStage((n) => Math.max(0, n - 1))}
                className="rounded border border-white/25 bg-transparent px-3.5 py-2 text-xs font-semibold text-white transition hover:border-white hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35 cursor-pointer"
              >
                &larr; Previous
              </button>
              <button
                type="button"
                disabled={activeStage === STAGES.length - 1}
                onClick={() => setActiveStage((n) => Math.min(STAGES.length - 1, n + 1))}
                className="rounded border border-white/25 bg-transparent px-3.5 py-2 text-xs font-semibold text-white transition hover:border-white hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35 cursor-pointer"
              >
                Next &rarr;
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: ORGANISATION & DIRECTORATES */}
      <section id="directorates" className="border-t border-white/10 bg-[#111214] py-20">
        <div className="mx-auto max-w-6xl px-6 lg:px-10">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-display text-3xl font-bold uppercase tracking-[0.02em] text-white sm:text-4xl">
                Directorates at ADA
              </h2>
              <p className="mt-1.5 text-sm text-neutral-400">
                Selected trainees are allotted to a department by Admin &amp; HR.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <input
                type="search"
                value={dirSearch}
                onChange={(e) => setDirSearch(e.target.value)}
                placeholder="Filter by name or domain"
                aria-label="Filter directorates"
                className="w-full border-b border-white/25 bg-transparent py-1.5 text-sm text-white placeholder:text-neutral-500 outline-none focus:border-[#c8a874] sm:w-56"
              />
              <div className="flex items-center gap-5" role="tablist" aria-label="Directorate group">
                {DIVISION_GROUPS.map((g, i) => (
                  <button
                    key={g.group}
                    type="button"
                    role="tab"
                    aria-selected={activeGroup === i}
                    onClick={() => {
                      setActiveGroup(i);
                      setDirSearch('');
                    }}
                    className={`border-b-2 pb-1 text-xs font-semibold uppercase tracking-[0.12em] whitespace-nowrap transition cursor-pointer ${
                      activeGroup === i
                        ? 'border-[#c8a874] text-[#f4f3ef]'
                        : 'border-transparent text-neutral-400 hover:text-white'
                    }`}
                  >
                    {i === 0 ? 'Technology (15)' : 'Projects (5)'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {filteredDirectorates.length === 0 ? (
            <p className="mt-8 text-sm text-neutral-400">No directorates match &ldquo;{dirSearch}&rdquo;.</p>
          ) : (
            <ul className="mt-8 grid grid-cols-1 gap-x-12 sm:grid-cols-2">
              {filteredDirectorates.map(([name, detail]) => (
                <li key={name} className="border-b border-white/10 py-4">
                  <div className="text-sm font-semibold text-white">{name}</div>
                  <div className="mt-0.5 text-xs text-neutral-400">{detail}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* SECTION 4: SERVICES & FAQ */}
      <section className="border-t border-white/10 bg-[#17191d] py-20">
        <div className="mx-auto max-w-6xl px-6 lg:px-10">
          <div className="grid gap-10 border-b border-white/12 pb-14 md:grid-cols-3">
            <Link to="/status-check" className="group block">
              <div className="mono text-xs text-[#c8a874]">01</div>
              <h3 className="mt-2 text-lg font-bold text-white transition group-hover:text-[#e6cfa8]">
                Track application &rarr;
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-neutral-400">
                Check your current status using your application number and date of birth.
              </p>
            </Link>
            <Link to="/verify" className="group block">
              <div className="mono text-xs text-[#c8a874]">02</div>
              <h3 className="mt-2 text-lg font-bold text-white transition group-hover:text-[#e6cfa8]">
                Verify a certificate &rarr;
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-neutral-400">
                Confirm the serial number or QR code printed on any ADA training certificate.
              </p>
            </Link>
            <Link to="/guidelines" className="group block">
              <div className="mono text-xs text-[#c8a874]">03</div>
              <h3 className="mt-2 text-lg font-bold text-white transition group-hover:text-[#e6cfa8]">
                Guidelines &amp; forms &rarr;
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-neutral-400">
                Review eligibility, reporting requirements and enclosures before applying.
              </p>
            </Link>
          </div>

          <div className="mt-14 grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <h2 className="font-display text-3xl font-bold uppercase tracking-[0.02em] text-white">
                Frequently asked questions
              </h2>
              <Link to="/faq" className="mt-3 inline-block text-xs font-semibold uppercase tracking-[0.12em] text-neutral-300 hover:text-white hover:underline">
                View all questions &rarr;
              </Link>
            </div>
            <div className="lg:col-span-8 divide-y divide-white/12 border-y border-white/12">
              {FAQS.map((item, idx) => {
                const open = openFaq === idx;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setOpenFaq(open ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 py-4 text-left cursor-pointer"
                    >
                      <span className="text-[15px] font-semibold text-white">{item.q}</span>
                      <span className="mono text-lg text-[#c8a874]">{open ? '−' : '+'}</span>
                    </button>
                    {open && (
                      <p className="animate-hero-fade pb-4 text-sm leading-relaxed text-neutral-300">
                        {item.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* OFFICIAL FOOTER */}
      <footer className="border-t border-white/10 bg-[#0b0c0e] px-6 py-14 text-xs text-neutral-400 lg:px-10">
        <div className="mx-auto grid max-w-6xl gap-10 md:grid-cols-4">
          <div className="space-y-3 md:col-span-2">
            <div className="flex items-center gap-3">
              <img
                src="/brand/ada-logo.png"
                alt="Aeronautical Development Agency"
                className="h-10 w-10 rounded-full bg-white p-0.5 object-contain"
              />
              <img
                src="/brand/drdo-logo.png"
                alt="DRDO"
                className="h-10 w-10 rounded-full bg-white p-0.5 object-contain"
              />
              <div>
                <div className="text-sm font-semibold text-white">
                  Aeronautical Development Agency
                </div>
                <div className="text-[11px] text-neutral-400">
                  Department of Defence R&amp;D, Ministry of Defence, Govt. of India
                </div>
              </div>
            </div>
            <p className="max-w-md leading-relaxed">
              P.B. No. 1718, Vimanapura Post, Bengaluru – 560017, Karnataka, India.
            </p>
          </div>

          <div>
            <div className="mb-3 font-semibold text-white">Portal</div>
            <ul className="space-y-2">
              <li><Link to="/login" className="hover:text-white">Redeem Code &amp; Apply</Link></li>
              <li><Link to="/status-check" className="hover:text-white">Track Application</Link></li>
              <li><Link to="/guidelines" className="hover:text-white">Guidelines &amp; Policy</Link></li>
              <li><Link to="/downloads" className="hover:text-white">Forms &amp; Downloads</Link></li>
              <li><Link to="/verify" className="hover:text-white">Verify Certificate</Link></li>
              <li><Link to="/faq" className="hover:text-white">FAQ</Link></li>
            </ul>
          </div>

          <div>
            <div className="mb-3 font-semibold text-white">Notice</div>
            <p className="leading-relaxed">
              Intake is strictly governed by ADA Ref. ADA/ADM/EST/0267/4/S.Trng: 2025. Commercial
              agents and unsolicited requests are not entertained.
            </p>
            <div className="mt-3 text-[11px] text-neutral-500">
              &copy; {new Date().getFullYear()} Aeronautical Development Agency
            </div>
          </div>
        </div>
      </footer>

      <MenuDrawer open={menuOpen} onClose={() => setMenuOpen(false)} />
    </div>
  );
};
