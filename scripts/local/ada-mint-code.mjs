// Mint one referral code for a browser test of the student sign-in screen.
const I = 'http://127.0.0.1:4001';
let cookie = '';
const call = async (path, { method = 'GET', body } = {}) => {
  const res = await fetch(I + path, {
    method,
    headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const set = res.headers.getSetCookie?.() ?? [];
  if (set.length) cookie = set.map((c) => c.split(';')[0]).join('; ');
  const buf = Buffer.from(await res.arrayBuffer());
  let json;
  try { json = JSON.parse(buf.toString('utf8')); } catch { json = null; }
  return { status: res.status, json };
};

const run = async () => {
  const a = await call('/api/staff/auth/email/request', { method: 'POST', body: { email: 'sponsor.lrde@ada.gov.in' } });
  if (a.status !== 202) throw new Error(`email request ${a.status} ${JSON.stringify(a.json)}`);
  const b = await call('/api/staff/auth/otp/verify', { method: 'POST', body: { challengeId: a.json.challengeId, code: a.json.devCode } });
  if (b.status !== 200) throw new Error(`verify ${b.status} ${JSON.stringify(b.json)}`);
  const issued = await call('/api/staff/referrals', { method: 'POST', body: { level: 'UG', studentName: 'Browser Test', studentEmail: `browser-${Date.now()}@college.edu.in` } });
  if (issued.status !== 200) throw new Error(`issue ${issued.status} ${JSON.stringify(issued.json)}`);
  console.log(issued.json.code);
};
run().catch((e) => { console.error(String(e)); process.exit(1); });
