const ts = Date.now();
const identifier = `qa.ratelimit.${ts}@wmsu.edu.ph`;
const statuses = [];
let retryAfter = null;
for (let i = 0; i < 12; i++) {
  const r = await fetch('http://127.0.0.1:5000/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Protection': '1' },
    body: JSON.stringify({ identifier, password: 'WrongPass123' }),
  });
  statuses.push(r.status);
  if (r.status === 429) retryAfter = r.headers.get('retry-after');
  await r.text();
}
console.log('identifier', identifier);
console.log('statuses', statuses.join(','));
console.log('retry-after on 429:', retryAfter);
const ok = statuses.slice(0, 10).every((s) => s === 401) && statuses[10] === 429;
console.log(ok ? '[PASS] login rate limit: 10x401 then 429' : '[FAIL] login rate limit not as expected');
process.exitCode = ok ? 0 : 1;
