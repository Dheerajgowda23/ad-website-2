import { PublicShell } from './ui.js';

const QA: { q: string; a: string }[] = [
  {
    q: 'How do I apply?',
    a: 'There is no open registration. You need a code: either an ADA employee refers you, or your Principal/HOD sends a recommendation letter to the Director (Admin & HR), ADA, and ADA emails you a code once it is received. With the code you fill in the online form.',
  },
  {
    q: 'I lost my code. What can I do?',
    a: 'Ask the person who gave it to you. An ADA employee can cancel it and issue a new one; for a code sent after your college letter, contact Admin & HR.',
  },
  {
    q: 'How do I come back to my application later?',
    a: 'Open the application page and enter the same code and the same email address. A new one-time code is sent to that email each time.',
  },
  {
    q: 'Who is eligible?',
    a: 'Indian citizens studying B.E./B.Tech (after the 4th or 6th semester, for 12 to 20 weeks) or M.E./M.Tech (3rd or 4th semester, for 6 to 12 months). ADA hosts up to 50 undergraduate and 25 postgraduate trainees at any time.',
  },
  {
    q: 'Is there a stipend or a fee?',
    a: 'Neither. ADA pays no stipend and charges no fee. Accommodation, food and travel are your own arrangement.',
  },
  {
    q: 'Which documents do I need?',
    a: 'To apply: a scan of the signed and sealed college recommendation letter (PDF), passport-size photo (JPG only), marksheets of all completed semesters (PDF), copy of latest Aadhaar card (PDF), and college ID card copy (PDF). To report: a police clearance certificate, a valid photo ID, and the undertaking countersigned by your Principal/HOD.',
  },
  {
    q: 'Can I change my application after submitting it?',
    a: 'Yes, until Admin & HR starts screening it. Your name, date of birth and Aadhaar digits cannot be changed after submission. If Admin & HR returns the application to you, you can correct it and submit again.',
  },
  {
    q: 'How do I check my status?',
    a: 'Use Track an application with your application number (for example ADA/INT/R/2026/0001) and date of birth, or sign in to see full details.',
  },
  {
    q: 'What happens to my Aadhaar number?',
    a: 'Only the first two and last four digits are collected and stored, and they are masked on every screen and document (for example, 48XXXXXX4821). Uploaded Aadhaar copies are encrypted at rest.',
  },
  {
    q: 'How can someone check my certificate?',
    a: 'Each certificate has a serial number and a QR code. Anyone can confirm it on the Verify a certificate page. A duplicate certificate is not issued.',
  },
];

export const FaqPage = () => (
  <PublicShell width="max-w-3xl">
    <h1 className="text-3xl font-bold tracking-tight">Questions and answers</h1>
    <p className="mt-2 text-[15px] text-ink-soft">About project work and summer training at the Aeronautical Development Agency, Bengaluru.</p>
    <div className="mt-8 space-y-3">
      {QA.map((item) => (
        <details key={item.q} className="group card">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-semibold">
            {item.q}
            <span aria-hidden="true" className="text-xl leading-none text-ada transition-transform group-open:rotate-45">
              +
            </span>
          </summary>
          <p className="border-t border-rule-soft px-5 py-4 text-[15px] leading-relaxed text-ink-soft">{item.a}</p>
        </details>
      ))}
    </div>
  </PublicShell>
);
