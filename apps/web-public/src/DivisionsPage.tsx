import { Link } from 'react-router-dom';
import { PublicShell } from './ui.js';

/**
 * ADA's divisions, from the organisation chart. Only department names are
 * shown — the people holding the posts change over time.
 */
const divisionGroups: { group: string; blurb: string; items: [string, string][] }[] = [
  {
    group: 'Technology Directorates',
    blurb: 'The technology directorates that design and develop ADA aircraft systems.',
    items: [
      ['Avionics & Weapon Systems', 'Mission avionics, sensors and weapon integration.'],
      ['Propulsion Systems', 'Engines and propulsion for combat aircraft.'],
      ['General Systems', 'Aircraft systems such as hydraulics, fuel and environmental control.'],
      ['Control Laws', 'Flight control laws and their design.'],
      ['Air Frame', 'Airframe structures design and development.'],
      ['Advanced Technology Development', 'Future technologies for next-generation aircraft.'],
      ['Information & Computing Technology', 'Software, simulation and computing systems.'],
      ['Aerodynamics & Performance', 'Aerodynamic design, wind-tunnel work and performance analysis.'],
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
    blurb: 'The aircraft programmes led from ADA.',
    items: [
      ['LCA Tejas', 'Design and development of the Light Combat Aircraft (Tejas).'],
      ['LCA Air Force Mk2', 'The Mk2 variant for the Indian Air Force.'],
      ['Naval Combat Aircraft', 'Carrier-based combat aircraft programme.'],
      ['Advanced Medium Combat Aircraft', 'Advanced stealth combat aircraft programme (AMCA).'],
      ['Flight Test', 'Flight testing of ADA-developed aircraft.'],
    ],
  },
];

export const DivisionsPage = () => (
  <PublicShell width="max-w-6xl">
    <p className="text-xs font-bold uppercase tracking-wider text-ada">Organisation of ADA</p>
    <h1 className="serif-heading mt-1 text-3xl font-bold tracking-tight text-ink">Core Divisions at ADA</h1>
    <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-ink-soft">
      ADA's technology directorates and project directorates. Selected students are allotted to a
      department by Admin &amp; HR.
    </p>

    {divisionGroups.map((group) => (
      <section key={group.group} className="mt-10" aria-labelledby={`group-${group.group}`}>
        <h2 id={`group-${group.group}`} className="text-lg font-bold text-ink">{group.group}</h2>
        <p className="mt-1 mb-4 text-sm text-muted">{group.blurb}</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {group.items.map(([name, detail]) => (
            <div key={name} className="card card-pad hover:border-ada/40">
              <h3 className="text-sm font-bold text-ink">{name}</h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-soft">{detail}</p>
            </div>
          ))}
        </div>
      </section>
    ))}

    <p className="mt-12 text-sm">
      <Link to="/" className="font-semibold text-ada hover:underline">← Back to the portal home</Link>
    </p>
  </PublicShell>
);
