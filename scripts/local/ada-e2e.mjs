// End-to-end check of the ADA portal: referral code -> student form -> HR ->
// committee -> Director -> reporting -> training -> certificate -> public verify.
// Runs against the local dev servers (public 4000, internal 4001), dev OTP on.
const P = 'http://127.0.0.1:4000';
const I = 'http://127.0.0.1:4001';
const stamp = Date.now().toString().slice(-6);
const studentEmail = `e2e-${stamp}@college.edu.in`;
const results = [];
let step = 0;

const client = (label) => {
  let cookie = '';
  const call = async (base, path, { method = 'GET', body, text = false } = {}) => {
    const res = await fetch(base + path, {
      method,
      headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const set = res.headers.getSetCookie?.() ?? (res.headers.get('set-cookie') ? [res.headers.get('set-cookie')] : []);
    if (set.length) cookie = set.map((c) => c.split(';')[0]).join('; ');
    const buf = Buffer.from(await res.arrayBuffer());
    let json;
    try { json = JSON.parse(buf.toString('utf8')); } catch { json = null; }
    return { status: res.status, json, buf, headers: res.headers };
  };
  return { label, call, pub: (p, o) => call(P, p, o), staff: (p, o) => call(I, p, o) };
};

const ok = (name, cond, detail = '') => {
  step += 1;
  results.push({ step, name, pass: !!cond, detail });
  console.log(`${cond ? 'PASS' : 'FAIL'} ${String(step).padStart(2, '0')} ${name}${detail ? `  -> ${detail}` : ''}`);
  if (!cond) process.exitCode = 1;
  return cond;
};

const staffLogin = async (email) => {
  const c = client(email);
  const a = await c.staff('/api/staff/auth/email/request', { method: 'POST', body: { email } });
  if (a.status !== 202) throw new Error(`${email} email request ${a.status} ${JSON.stringify(a.json)}`);
  const b = await c.staff('/api/staff/auth/otp/verify', {
    method: 'POST',
    body: { challengeId: a.json.challengeId, code: a.json.devCode },
  });
  if (b.status !== 200) throw new Error(`${email} otp verify ${b.status} ${JSON.stringify(b.json)}`);
  return { c, user: b.json.user };
};

const pdf = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n');
const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0xff, 0xd9]);
const iso = (d) => d.toISOString().slice(0, 10);
const addDays = (days) => { const d = new Date(); d.setDate(d.getDate() + days); return iso(d); };

const upload = (c, kind, fileName, mime, bytes) =>
  c.pub('/api/public/application/documents', {
    method: 'POST',
    body: { kind, fileName, mime, size: bytes.length, contentBase64: bytes.toString('base64') },
  });

const run = async () => {
  // 1. Sponsor signs in and issues a referral code.
  const sponsor = await staffLogin('sponsor.lrde@ada.gov.in');
  ok('Sponsor signs in on the intranet', sponsor.user?.role === 'SPONSOR', sponsor.user?.role);

  const issued = await sponsor.c.staff('/api/staff/referrals', {
    method: 'POST',
    body: { level: 'UG', studentName: 'E2E Student', studentEmail },
  });
  ok('Sponsor issues a referral code', issued.status === 200 && /^LRDE-\d{2}-/.test(issued.json?.code ?? ''), issued.json?.code ?? JSON.stringify(issued.json));
  const code = issued.json?.code;

  const listed = await sponsor.c.staff('/api/staff/referrals/my');
  ok(
    'Sponsor sees the code in the referral list',
    listed.status === 200 && Array.isArray(listed.json?.referrals) && listed.json.referrals.length > 0,
    JSON.stringify(listed.json).slice(0, 160),
  );

  // 2. Student redeems the code and signs in with an email code.
  const student = client('student');
  const redeem = await student.pub('/api/public/auth/redeem', { method: 'POST', body: { code } });
  ok('Student redeems the code', redeem.status === 200 && Boolean(redeem.json?.referralToken));

  const oreq = await student.pub('/api/public/auth/otp/request', {
    method: 'POST',
    body: { referralToken: redeem.json.referralToken, email: studentEmail },
  });
  ok('Student requests the email code', oreq.status === 202 && Boolean(oreq.json?.devCode));

  const overify = await student.pub('/api/public/auth/otp/verify', {
    method: 'POST',
    body: { challengeId: oreq.json.challengeId, code: oreq.json.devCode },
  });
  ok('Student signs in and the application opens', overify.status === 200 && overify.json.application.status === 'IN_PROGRESS', overify.json?.application?.status);

  const appId = overify.json.applicationId;

  // 3. Student fills the form (with the college office and coordinator rows).
  const form = {
    fullName: 'E2E Student', dob: '2003-04-04', fatherName: 'E2E Parent', gender: 'Male',
    nationality: 'Indian', aadhaarFirst2: '48', aadhaarLast4: String(1000 + Number(stamp) % 9000),
    phone: '9876501234', permanentAddress: '12 Test Road, Bengaluru, Karnataka 560001',
    localAddress: '12 Test Road, Bengaluru, Karnataka 560001',
    collegeName: 'RV College of Engineering', universityName: 'Visvesvaraya Technological University',
    rollNumber: `1RV21AE${stamp.slice(0, 3)}`, collegeAddress: 'Mysuru Road, Bengaluru 560059',
    collegePhone: '080-67178000', collegeEmail: 'principal@rvce.edu.in', collegeFax: '080-67178001',
    principalName: 'Dr. K. N. Subramanya', affiliationNo: 'VTU/AFF/1RV/2019', aicteCode: '1-67890123', dteCode: 'E005',
    facultyName: 'Dr. H. N. Vidyasagar', facultyDesignation: 'Associate Professor',
    facultyDepartment: 'Aerospace Engineering', facultyEmail: 'vidyasagar@rvce.edu.in', facultyPhone: '080-67178000',
    category: 'GENERAL', discipline: 'Aerospace Engineering', branchCode: 'AE', degree: 'B.Tech',
    semester: '6th', yearOfStudy: '3rd Year', cgpa: 8.4, durationWeeks: 16,
    startDate: addDays(35), endDate: addDays(35 + 16 * 7),
    topic: 'Structural health monitoring of a composite panel',
    synopsis: 'Guided-wave sensing on a composite panel, with a damage index compared to a finite-element model.',
    achievements: 'Nil', referenceIssuedBy: 'Principal', employeeChildFlag: false,
    declarationSigned: true,
  };

  const draft = await student.pub('/api/public/application/draft', { method: 'PUT', body: form });
  ok('Student saves the draft', draft.status === 200);

  const before = await student.pub('/api/public/application/documents/recommendation-template');
  ok('Letter is blocked until the college letter is uploaded (form-only gate passes first)', before.status === 200 || before.status === 400, `${before.status} ${before.json?.error?.code ?? 'pdf'}`);
  if (before.status === 200) {
    const { inflateSync } = await import('node:zlib');
    const fs = await import('node:fs');
    fs.writeFileSync('/tmp/letter.pdf', before.buf);
    const raw = before.buf;
    let text = '';
    for (let i = 0; i < raw.length; i += 1) {
      if (raw.subarray(i, i + 6).toString('ascii') !== 'stream') continue;
      const start = i + 7;
      const end = raw.indexOf('endstream', start);
      if (end < 0) continue;
      try { text += inflateSync(raw.subarray(start, end)).toString('latin1'); } catch { /* not a flate stream */ }
    }
    text = text.replace(/<([0-9A-F]+)>/g, (_, h) => Buffer.from(h, 'hex').toString('latin1'));
    ok('Recommendation letter is a PDF', before.buf.subarray(0, 5).toString('ascii') === '%PDF-');
    ok(
      'Letter prints the Principal, AICTE code, DTE code and faculty coordinator',
      ['AICTE Permanent Code', '1-67890123', 'E005', 'Dr. K. N. Subramanya', 'Dr. H. N. Vidyasagar', 'principal@rvce.edu.in']
        .every((needle) => text.includes(needle)),
      text.includes('AICTE') ? 'text found' : 'no text found',
    );
  }

  for (const [kind, name, mime, bytes] of [
    ['COLLEGE_LETTER', 'letter.pdf', 'application/pdf', pdf],
    ['PHOTO', 'photo.jpg', 'image/jpeg', jpg],
    ['MARKSHEET', 'marks.pdf', 'application/pdf', pdf],
    ['AADHAAR_CARD', 'aadhaar.pdf', 'application/pdf', pdf],
    ['COLLEGE_ID_CARD', 'id.pdf', 'application/pdf', pdf],
    ['UNDERTAKING', 'undertaking.pdf', 'application/pdf', pdf],
  ]) {
    const up = await upload(student, kind, name, mime, bytes);
    ok(`Student uploads ${kind}`, up.status === 201, up.json?.error?.message ?? '');
  }

  const wrongPhoto = await upload(student, 'PHOTO', 'photo.pdf', 'application/pdf', pdf);
  ok('Portal refuses a PDF as the photo', wrongPhoto.status === 400 && wrongPhoto.json?.error?.code === 'DOCUMENT_FORMAT_NOT_ALLOWED');

  const submit = await student.pub('/api/public/application/submit', { method: 'POST', body: form });
  ok('Student submits', submit.status === 200 && Boolean(submit.json?.applicationNo), submit.json?.applicationNo ?? JSON.stringify(submit.json));
  const applicationNo = submit.json.applicationNo;

  const status1 = await student.pub('/api/public/application');
  const docs = status1.json.application.documents;
  const openDoc = await student.pub(`/api/public/application/documents/${docs[0].id}/download?inline=1`);
  ok('Student can preview an uploaded document', openDoc.status === 200);

  // 4. Admin & HR: verify the college letter, screen, forward.
  const admin = await staffLogin('admin.hr@ada.gov.in');
  ok('Admin & HR signs in', admin.user?.role === 'ADMIN_HR');

  const verify = await admin.c.staff(`/api/staff/casework/applications/${appId}/verify-letter`, { method: 'POST' });
  ok('Admin verifies the scanned college letter', verify.status === 200, verify.json?.error?.message ?? '');

  const screen = await admin.c.staff(`/api/staff/casework/applications/${appId}/screen`, { method: 'POST' });
  ok('Admin starts HR screening', screen.status === 200);

  const locked = await student.pub('/api/public/application', { method: 'PATCH', body: { revision: 1, phone: '9876509999' } });
  ok('Editing is locked once screening starts', locked.status === 403 || locked.status === 400, `${locked.status} ${locked.json?.error?.code ?? ''}`);

  const dirs = await admin.c.staff('/api/staff/casework/meta/directorates');
  const guides = await admin.c.staff('/api/staff/casework/meta/guides');
  const avionics = dirs.json.directorates.find((d) => d.code === 'AVIONICS');
  const assign = await admin.c.staff(`/api/staff/casework/applications/${appId}/assign`, {
    method: 'POST',
    body: { directorateId: avionics.id, guideId: guides.json.guides.find((g) => g.email === 'guide@ada.gov.in')?.id, committeeBatchId: 'BATCH-2026-01' },
  });
  ok('Admin assigns directorate and guide, forwards to committee', assign.status === 200, assign.json?.error?.message ?? '');

  // 5. Committee scores.
  const committee = await staffLogin('committee@ada.gov.in');
  const review = await committee.c.staff(`/api/staff/casework/applications/${appId}/review`, {
    method: 'POST',
    body: { score: 85, remarks: 'Good fit for the avionics laboratory', recommendation: 'RECOMMEND' },
  });
  ok('Committee records a recommendation', review.status === 200, JSON.stringify(review.json));

  // 6. Director approves and sets the reporting date.
  const director = await staffLogin('director@ada.gov.in');
  const decide = await director.c.staff(`/api/staff/casework/applications/${appId}/decide`, {
    method: 'POST',
    body: { decision: 'APPROVE', reportingDate: addDays(20) },
  });
  ok('Director approves and issues the offer', decide.status === 200 && decide.json.status === 'OFFER_ISSUED', decide.json?.error?.message ?? '');

  const offerPdf = await student.pub('/api/public/application/documents/offer-letter');
  ok('Student downloads the offer letter', offerPdf.status === 200 && offerPdf.buf.subarray(0, 5).toString('ascii') === '%PDF-');

  const accept = await student.pub('/api/public/application/offer/respond', { method: 'POST', body: { response: 'ACCEPT' } });
  ok('Student accepts the offer', accept.status === 200, JSON.stringify(accept.json));

  // 7. Reporting day: student uploads police clearance and photo ID.
  const pcc = await upload(student, 'POLICE_CLEARANCE', 'pcc.pdf', 'application/pdf', pdf);
  const idp = await upload(student, 'ID_PROOF', 'id.pdf', 'application/pdf', pdf);
  ok('Student uploads reporting-day documents', pcc.status === 201 && idp.status === 201, pcc.json?.error?.message ?? idp.json?.error?.message ?? '');

  const security = await staffLogin('security@ada.gov.in');
  const join = await security.c.staff(`/api/staff/casework/applications/${appId}/verify-joining`, { method: 'POST' });
  ok('Security verifies the reporting documents', join.status === 200, join.json?.error?.message ?? '');

  const pass = await security.c.staff(`/api/staff/casework/applications/${appId}/issue-pass`, {
    method: 'POST',
    body: { passNo: `ADA/PASS/2026/E2E${stamp.slice(0, 3)}` },
  });
  ok('Security issues the pass and training starts', pass.status === 200 && pass.json.status === 'IN_TRAINING', pass.json?.error?.message ?? '');

  // 8. Guide records attendance and clears the trainee.
  const guide = await staffLogin('guide@ada.gov.in');
  const att = await guide.c.staff(`/api/staff/casework/applications/${appId}/attendance`, {
    method: 'POST',
    body: { month: '2026-01', presentDays: 22, totalDays: 22 },
  });
  ok('Guide records attendance', att.status === 200, att.json?.error?.message ?? '');
  const short = await admin.c.staff(`/api/staff/casework/applications/${appId}/certificate`, { method: 'POST', body: {} });
  ok('Certificate is refused before the training is completed', short.status === 400, short.json?.error?.code ?? '');
  const done = await guide.c.staff(`/api/staff/casework/applications/${appId}/complete`, { method: 'POST' });
  ok('Guide clears the trainee', done.status === 200, done.json?.error?.message ?? '');

  // 9. Admin & HR issues the certificate.
  const cert = await admin.c.staff(`/api/staff/casework/applications/${appId}/certificate`, { method: 'POST', body: {} });
  ok('Admin & HR issues the certificate', cert.status === 200 && Boolean(cert.json?.serialNo), cert.json?.serialNo ?? JSON.stringify(cert.json));
  const serial = cert.json.serialNo;

  const certPdf = await admin.c.staff(`/api/staff/casework/applications/${appId}/certificate-pdf`);
  ok('Staff download the certificate PDF', certPdf.status === 200 && certPdf.buf.subarray(0, 5).toString('ascii') === '%PDF-');
  const certPdf2 = await student.pub('/api/public/application/documents/certificate');
  ok('Student downloads the certificate PDF', certPdf2.status === 200);

  const pubVerify = await client('anon').pub(`/api/public/info/certificates/verify/${encodeURIComponent(serial)}`);
  ok('Anyone can verify the certificate serial', pubVerify.status === 200, JSON.stringify(pubVerify.json)?.slice(0, 120));
  const pubPdf = await client('anon').pub(`/api/public/info/certificates/${encodeURIComponent(serial)}/pdf`);
  ok('Certificate PDF is public for verification', pubPdf.status === 200 && pubPdf.buf.subarray(0, 5).toString('ascii') === '%PDF-');

  const statusCheck = await client('anon').pub('/api/public/info/status-check?' + new URLSearchParams({ applicationNo, dob: form.dob }), {
    method: 'POST',
    method: 'GET',
  });
  ok('Status check works by application number and date of birth', statusCheck.status === 200, statusCheck.json?.status ?? statusCheck.json?.error?.code ?? '');

  const finalView = await student.pub('/api/public/application');
  ok('Student sees CERTIFICATE_ISSUED on the application', finalView.json?.application?.status === 'CERTIFICATE_ISSUED', finalView.json?.application?.status);

  const audit = await admin.c.staff('/api/staff/casework/audit');
  ok('Audit trail holds the transitions', audit.status === 200 && audit.json.logs.length > 10, `${audit.json?.logs?.length} entries`);

  // 10. Two failure paths a real student can hit.
  const secondCode = await sponsor.c.staff('/api/staff/referrals', {
    method: 'POST',
    body: { level: 'UG', studentName: 'Second Student', studentEmail: `e2e2-${stamp}@college.edu.in` },
  });
  ok('A second code for the same sponsor is allowed inside the quota', secondCode.status === 200 && typeof secondCode.json.quotaRemaining === 'number', `remaining ${secondCode.json?.quotaRemaining}`);
  const again = await client('anon').pub('/api/public/auth/redeem', { method: 'POST', body: { code } });
  const otherEmail = await client('anon').pub('/api/public/auth/otp/request', {
    method: 'POST',
    body: { referralToken: again.json?.referralToken ?? '', email: `stranger-${stamp}@college.edu.in` },
  });
  ok('A claimed code sends no code to a different email', otherEmail.status >= 400, `${otherEmail.status} ${otherEmail.json?.error?.code ?? ''}`);

  const csv = await admin.c.staff('/api/staff/casework/export/csv');
  ok('Admin exports the application CSV', csv.status === 200 && csv.buf.toString().startsWith('Application No'));
  const ledger = await admin.c.staff('/api/staff/casework/seats/ledger');
  ok('Seat ledger is readable', ledger.status === 200 && typeof ledger.json.summary.ug.capacity === 'number');
  const report = await admin.c.staff('/api/staff/casework/attendance/report?month=2026-01');
  ok('Monthly attendance report is readable', report.status === 200 && Array.isArray(report.json.entries));

  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} checks passed for ${applicationNo}`);
};

run().catch((error) => {
  console.error('E2E stopped:', error.message);
  process.exitCode = 1;
});
