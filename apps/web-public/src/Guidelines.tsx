import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { PublicShell } from './ui.js';

/**
 * Summary of ADA's guidelines for project work / summer training
 * (letter ADA/ADM/EST/0267/4/S.Trg: 2025, 31 Dec 2025, with Annexures I and II).
 */

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="card card-pad">
    <h2 className="text-lg font-semibold">{title}</h2>
    <div className="mt-3 space-y-3 text-[15px] leading-relaxed text-ink-soft">{children}</div>
  </section>
);

const STEPS: [string, string][] = [
  ['Get a code', 'An ADA employee refers you and gives you a code; or your Principal/HOD sends a recommendation letter to the Director (Admin & HR), and ADA emails you a code when it is received.'],
  ['Apply online', 'Enter the code, confirm your email, fill in the form and upload the signed and sealed college recommendation letter.'],
  ['Screening', 'Admin & HR checks your eligibility and documents. You may be asked to correct something.'],
  ['Committee', 'A committee constituted by the Director (Admin & HR) reviews applications that meet the criteria.'],
  ['Decision', 'The Director (Admin & HR) decides, with or without assigning reasons, and fixes the period of training.'],
  ['Reporting', 'If selected, report on the notified date with a police clearance certificate, photo ID and the countersigned undertaking.'],
  ['Training', 'Work under an ADA scientist. 100% attendance is required.'],
  ['Certificate', 'After guide clearance, Admin & HR issues a certificate signed by the Director (Admin & HR).'],
];

export const GuidelinesPage = () => (
  <PublicShell>
    <p className="text-sm text-muted">Ref. ADA/ADM/EST/0267/4/S.Trg: 2025 · 31 December 2025</p>
    <h1 className="mt-1 text-3xl font-bold tracking-tight">Project work and summer training at ADA</h1>
    <p className="mt-3 max-w-3xl text-[15px] leading-relaxed text-ink-soft">
      The Aeronautical Development Agency offers training to undergraduate and postgraduate engineering students, who are exposed to aerospace technologies during their work. The number of trainees each year depends on ADA’s commitments, vacancies, mentors and infrastructure.
    </p>
    <div className="mt-6 flex flex-wrap gap-3">
      <Link to="/login" className="btn">
        I have a code
      </Link>
      <Link to="/status-check" className="btn-secondary">
        Track an application
      </Link>
    </div>

    <div className="mt-10 space-y-6">
      <section className="card overflow-x-auto">
        <h2 className="px-6 pt-5 text-lg font-semibold">Who can apply</h2>
        <table className="mt-3 w-full text-left text-sm">
          <thead>
            <tr className="border-y border-rule bg-slate-50 text-ink-soft">
              <th className="px-6 py-2.5 font-semibold">Programme</th>
              <th className="px-6 py-2.5 font-semibold">Duration</th>
              <th className="px-6 py-2.5 font-semibold">Places at any time</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-rule-soft">
              <td className="px-6 py-3">B.E./B.Tech, project training after the 4th or 6th semester</td>
              <td className="px-6 py-3">12 to 20 weeks (maximum)</td>
              <td className="num px-6 py-3">50</td>
            </tr>
            <tr>
              <td className="px-6 py-3">M.E./M.Tech, project work in the 3rd or 4th semester</td>
              <td className="px-6 py-3">6 to 12 months</td>
              <td className="num px-6 py-3">25</td>
            </tr>
          </tbody>
        </table>
        <p className="px-6 pt-3 pb-5 text-sm text-muted">Only Indian citizens are eligible. Preference is given to children of ADA employees.</p>
      </section>

      <section className="card card-pad">
        <h2 className="text-lg font-semibold">How it works</h2>
        <ol className="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-2">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="flex gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ada text-sm font-semibold text-white">{i + 1}</span>
              <div>
                <p className="font-semibold">{title}</p>
                <p className="mt-0.5 text-sm leading-relaxed text-ink-soft">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <Section title="For colleges">
        <p>
          The Principal or Head of Department may send a recommendation letter to the Director (Admin &amp; HR), Aeronautical Development Agency, P.B. No. 1718, Vimanapura Post, Bengaluru 560017, preferably a month before the proposed start. A hard copy of the letter and the student’s resume is required.
        </p>
        <p>The letter must state that the student is a bona fide student of the institute, the exact period (from, to, and number of weeks or months), that the student is an Indian citizen, the student’s conduct, and the topic with a synopsis of no more than 150 words.</p>
        <p>If students recommended by an institute are found irregular or undisciplined, no further students from that institute will be considered.</p>
        <a className="btn-secondary btn-sm" href="/api/public/info/guidelines/annexure-blank">
          Recommendation letter format (PDF)
        </a>
      </Section>

      <Section title="Conditions of training">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>No stipend or financial assistance is paid. The Apprentices Act 1961 does not apply. ADA is not obliged to offer employment and is not liable for injury during the attachment.</li>
          <li>Accommodation, food and travel are the student’s own responsibility.</li>
          <li>Working hours are 9:00 am to 5:00 pm, in decent dress. 100% attendance is required for the certificate; tell your guide by SMS or email if you cannot attend.</li>
          <li>Training starts on the notified date. If you do not report that day, the registration is cancelled and the date is not changed.</li>
          <li>No internet or LAN access. Mobile phones, laptops, USB drives and other storage media are not allowed inside ADA.</li>
          <li>Access is limited to your work room, the library and the canteen.</li>
          <li>All information is confidential and may not be copied, shared or used outside ADA. Demonstrations need the Technology/Project Director’s permission; publications are cleared through ADA’s procedure.</li>
          <li>Breaking these rules ends the training of the whole group.</li>
        </ul>
      </Section>

      <Section title="When you report">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>A Police Clearance Certificate from the police of your place of residence, showing your period of stay and address. You cannot join without it.</li>
          <li>A valid photo ID.</li>
          <li>The undertaking accepting these terms, signed by you and countersigned by your Principal/HOD with the college seal.</li>
        </ul>
      </Section>

      <Section title="At the end of training">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Return all data, files, books, reports and other material, and keep no copies.</li>
          <li>Name your ADA guide as co-guide in your project report, and give a copy of the report to the Technology/Project Director.</li>
          <li>Obtain clearance from your guide. Admin &amp; HR then issues the certificate in the standard format, signed by the Director (Admin &amp; HR).</li>
          <li>A duplicate certificate is not issued. There are no marks or grades, and ADA officials should not be approached for recommendations.</li>
        </ul>
        <Link to="/verify" className="btn-secondary btn-sm">
          Verify a certificate
        </Link>
      </Section>
    </div>
  </PublicShell>
);
