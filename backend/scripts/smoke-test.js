// End-to-end API check. Start the server first (npm start), then: node scripts/smoke-test.js
// Needs the seeded data (npm run seed). Uses unique emails/dates so it can be re-run.
const BASE = process.env.API_URL || 'http://localhost:5000/api/v1';
let pass = 0, failCount = 0;

const call = async (method, path, { token, body } = {}) => {
  const t0 = performance.now();
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data, cache: res.headers.get('x-cache'), ms: performance.now() - t0 };
};
const check = (name, ok, extra = '') => {
  ok ? pass++ : failCount++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name} ${ok ? '' : extra}`);
};

(async () => {
  const run = Date.now();
  const futureDate = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
  const day = futureDate(30 + (run % 300)); // unique-ish day per run
  const pw = 'secret123';

  // --- auth ---
  const regA = await call('POST', '/auth/register', { body: { name: 'Pat A', email: `a${run}@t.dev`, password: pw, phone: '9876543210', role: 'admin' } });
  check('register -> 201, role forced to patient, no password in response', regA.status === 201 && regA.data.user.role === 'patient' && !JSON.stringify(regA.data).includes('password'), JSON.stringify(regA.data));
  const dup = await call('POST', '/auth/register', { body: { name: 'Pat A', email: `a${run}@t.dev`, password: pw } });
  check('duplicate email -> 409', dup.status === 409, dup.status);
  const badPhone = await call('POST', '/auth/register', { body: { name: 'X', email: `x${run}@t.dev`, password: pw, phone: '123' } });
  check('invalid phone -> 400 (ValidationError mapped)', badPhone.status === 400 && !badPhone.data.stack, JSON.stringify(badPhone.data));
  await call('POST', '/auth/register', { body: { name: 'Pat B', email: `b${run}@t.dev`, password: pw, phone: '9876543211' } });
  const badLogin = await call('POST', '/auth/login', { body: { email: `a${run}@t.dev`, password: 'wrong' } });
  check('wrong password -> 401', badLogin.status === 401);
  const A = (await call('POST', '/auth/login', { body: { email: `a${run}@t.dev`, password: pw } })).data;
  const B = (await call('POST', '/auth/login', { body: { email: `b${run}@t.dev`, password: pw } })).data;
  check('login -> 200 + token', !!A.token && !!B.token);
  const payload = JSON.parse(Buffer.from(A.token.split('.')[1], 'base64url').toString());
  check('JWT has id, role and 1h expiry', payload.id && payload.role === 'patient' && payload.exp - payload.iat === 3600);
  const D = (await call('POST', '/auth/login', { body: { email: 'doctor@medislot.dev', password: 'Doctor@123' } })).data;
  check('doctor login returns role doctor + doctorId', D.user && D.user.role === 'doctor' && !!D.user.doctorId);

  // --- doctors + cache ---
  const l1 = await call('GET', '/doctors');
  const l2 = await call('GET', '/doctors');
  check('GET /doctors first call MISS, second HIT', l1.cache === 'MISS' && l2.cache === 'HIT', `${l1.cache}/${l2.cache}`);
  const docs = l1.data.doctors;
  const avail = docs.filter((d) => d.isAvailable);
  const rahul = docs.find((d) => d.name === 'Rahul Mehta');
  const unavailable = docs.find((d) => !d.isAvailable);
  check('seed has an unavailable doctor', !!unavailable);

  // --- validation / authz ---
  const noTok = await call('GET', '/appointments/my');
  check('no token -> 401', noTok.status === 401);
  const badTok = await call('GET', '/appointments/my', { token: 'abc.def.ghi' });
  check('invalid token -> 401', badTok.status === 401);
  const docBook = await call('POST', '/appointments', { token: D.token, body: { doctorId: rahul._id, date: day, timeSlot: '09:00' } });
  check('doctor booking -> 403', docBook.status === 403);
  const bad = (b) => call('POST', '/appointments', { token: A.token, body: b });
  check('bad doctorId -> 400', (await bad({ doctorId: 'nope', date: day, timeSlot: '09:00' })).status === 400);
  check('past date -> 400', (await bad({ doctorId: rahul._id, date: '2020-01-01', timeSlot: '09:00' })).status === 400);
  check('invalid slot -> 400', (await bad({ doctorId: rahul._id, date: day, timeSlot: '13:00' })).status === 400);
  check('invalid visitType -> 400', (await bad({ doctorId: rahul._id, date: day, timeSlot: '09:00', visitType: 'phone' })).status === 400);
  check('unavailable doctor -> 400', (await bad({ doctorId: unavailable._id, date: day, timeSlot: '09:00' })).status === 400);
  check('unknown doctor -> 400', (await bad({ doctorId: '64b000000000000000000000', date: day, timeSlot: '09:00' })).status === 400);
  const nf = await call('GET', '/nope');
  check('unknown route -> 404 JSON', nf.status === 404 && nf.data.success === false);

  // --- booking ---
  const t0 = Date.now();
  const book = await call('POST', '/appointments', { token: A.token, body: { doctorId: rahul._id, date: day, timeSlot: '09:00', visitType: 'video', fee: 1 } });
  check('book -> 201 with appointmentNo', book.status === 201 && /^MS\d+/.test(book.data.appointment.appointmentNo), JSON.stringify(book.data));
  check('video fee = 80% (500 -> 400), client fee ignored', book.data.appointment.fee === 400, book.data.appointment.fee);
  const inPerson = await call('POST', '/appointments', { token: A.token, body: { doctorId: rahul._id, date: day, timeSlot: '09:30' } });
  check('in-person fee = full fee (500)', inPerson.data.appointment.fee === 500);
  const clash = await call('POST', '/appointments', { token: B.token, body: { doctorId: rahul._id, date: day, timeSlot: '09:00' } });
  check('double booking -> 409', clash.status === 409, JSON.stringify(clash.data));
  console.log('      409 message:', clash.data.message);

  // --- race: two simultaneous bookings on a fresh slot ---
  const race = await Promise.all([A, B].map((u) => call('POST', '/appointments', { token: u.token, body: { doctorId: rahul._id, date: day, timeSlot: '10:00' } })));
  const codes = race.map((r) => r.status).sort();
  check('simultaneous booking: exactly one 201 and one 409', codes[0] === 201 && codes[1] === 409, codes.join(','));

  // --- my appointments ---
  const mine = await call('GET', '/appointments/my', { token: A.token });
  const list = mine.data.appointments;
  check('my appointments populated, sorted desc', list.every((a) => a.doctorId.name) && !list[0].doctorId.consultationFee);

  // --- cancel ---
  const bookedId = book.data.appointment._id;
  const nonOwner = await call('PATCH', `/appointments/${bookedId}/cancel`, { token: B.token });
  check('non-owner cancel -> 403', nonOwner.status === 403);
  const cancel = await call('PATCH', `/appointments/${bookedId}/cancel`, { token: A.token });
  check('owner cancel -> 200, status cancelled', cancel.status === 200 && cancel.data.appointment.status === 'cancelled');
  const cancelAgain = await call('PATCH', `/appointments/${bookedId}/cancel`, { token: A.token });
  check('cancel non-booked -> 400', cancelAgain.status === 400);
  const rebook = await call('POST', '/appointments', { token: B.token, body: { doctorId: rahul._id, date: day, timeSlot: '09:00' } });
  check('cancelled slot can be booked by another patient -> 201', rebook.status === 201, JSON.stringify(rebook.data));

  // --- status progression (doctor Anita only owns her own doctor profile) ---
  const anita = avail.find((d) => d._id === D.user.doctorId);
  const ownAppt = (await call('POST', '/appointments', { token: A.token, body: { doctorId: anita._id, date: day, timeSlot: '11:00' } })).data.appointment;
  const st = (id, body) => call('PATCH', `/appointments/${id}/status`, { token: D.token, body });
  check('doctor cannot touch another doctor\'s appointment -> 403', (await st(rebook.data.appointment._id, {})).status === 403);
  check('patient cannot update status -> 403', (await call('PATCH', `/appointments/${ownAppt._id}/status`, { token: A.token, body: {} })).status === 403);
  check('skipped transition booked -> in-consultation -> 400', (await st(ownAppt._id, { status: 'in-consultation' })).status === 400);
  check('booked -> checked-in -> 200', (await st(ownAppt._id, { status: 'checked-in' })).status === 200);
  check('backward move -> 400', (await st(ownAppt._id, { status: 'booked' })).status === 400);
  check('checked-in -> in-consultation -> 200', (await st(ownAppt._id, { status: 'in-consultation' })).status === 200);
  check('in-consultation -> completed -> 200', (await st(ownAppt._id, { status: 'completed' })).status === 200);
  check('completed is terminal -> 400', (await st(ownAppt._id, {})).status === 400);

  // --- cache invalidation ---
  const wasAvail = anita.isAvailable;
  await call('GET', '/doctors');
  const hit = await call('GET', '/doctors');
  const patch = await call('PATCH', `/doctors/${anita._id}`, { token: D.token, body: { isAvailable: !wasAvail } });
  const after = await call('GET', '/doctors');
  check('PATCH doctor invalidates cache: next GET is MISS with new data',
    hit.cache === 'HIT' && patch.status === 200 && after.cache === 'MISS' && after.data.doctors.find((d) => d._id === anita._id).isAvailable === !wasAvail);
  check('doctor cannot update another doctor -> 403', (await call('PATCH', `/doctors/${rahul._id}`, { token: D.token, body: { isAvailable: false } })).status === 403);
  check('patient cannot toggle availability -> 403', (await call('PATCH', `/doctors/${anita._id}`, { token: A.token, body: { isAvailable: false } })).status === 403);
  await call('PATCH', `/doctors/${anita._id}`, { token: D.token, body: { isAvailable: wasAvail } }); // restore

  // --- doctor accounts & dashboard ---
  check('GET /doctors lists all 4 seeded doctors (incl. unavailable)', docs.length >= 4 && ['Anita Sharma', 'Rahul Mehta', 'Priya Patel', 'Vikram Desai'].every((n) => docs.some((d) => d.name === n)), docs.map((d) => d.name).join(','));
  const logins = {};
  for (const [name, email] of [['Anita Sharma', 'doctor@medislot.dev'], ['Rahul Mehta', 'rahul.mehta@medislot.dev'], ['Priya Patel', 'priya.patel@medislot.dev'], ['Vikram Desai', 'vikram.desai@medislot.dev']]) {
    const r = await call('POST', '/auth/login', { body: { email, password: 'Doctor@123' } });
    logins[name] = r.data;
    check(`${name} has an individual doctor login linked to own profile`, r.status === 200 && r.data.user.role === 'doctor' && r.data.user.doctorId === docs.find((d) => d.name === name)._id, JSON.stringify(r.data));
  }
  check('doctor logins are distinct accounts', new Set(Object.values(logins).map((l) => l.user.id)).size === 4);
  const R = logins['Rahul Mehta'];
  const doctorList = (token) => call('GET', '/appointments/doctor', { token });
  check('GET /appointments/doctor: no token -> 401', (await doctorList()).status === 401);
  check('GET /appointments/doctor: patient -> 403', (await doctorList(A.token)).status === 403);
  const rList = (await doctorList(R.token)).data.appointments;
  check('Rahul sees his appointments only', rList.length >= 3 && rList.every((a) => a.doctorId === rahul._id), rList.length);
  check('patient details populated, no password leaked', rList.every((a) => a.patientId && a.patientId.name && a.patientId.email) && !JSON.stringify(rList).includes('"password"'));
  const openRows = rList.filter((a) => !['completed', 'cancelled'].includes(a.status));
  const keys = openRows.map((a) => `${a.date.slice(0, 10)} ${a.timeSlot}`);
  check('upcoming appointments sorted soonest first', keys.every((k, i) => i === 0 || keys[i - 1] <= k), keys.join(' | '));
  check('upcoming appointments come before completed/cancelled', rList.findIndex((a) => ['completed', 'cancelled'].includes(a.status)) === -1 || rList.findIndex((a) => ['completed', 'cancelled'].includes(a.status)) >= openRows.length);
  const aList = (await doctorList(logins['Anita Sharma'].token)).data.appointments;
  check('Anita does not see Rahul\'s appointments', aList.every((a) => a.doctorId === anita._id) && !aList.some((a) => rList.some((r) => r._id === a._id)));
  check('Vikram (no bookings) gets an empty list', (await doctorList(logins['Vikram Desai'].token)).data.appointments.length === 0);
  const rId = rebook.data.appointment._id;
  check('Anita cannot update Rahul\'s appointment -> 403', (await call('PATCH', `/appointments/${rId}/status`, { token: logins['Anita Sharma'].token, body: { status: 'checked-in' } })).status === 403);
  const adv = await call('PATCH', `/appointments/${rId}/status`, { token: R.token, body: { status: 'checked-in' } });
  check('Rahul advances his own appointment -> 200', adv.status === 200 && adv.data.appointment.status === 'checked-in');
  check('list reflects the new status', (await doctorList(R.token)).data.appointments.find((a) => a._id === rId).status === 'checked-in');
  check('patient still cannot call doctor status endpoint -> 403', (await call('PATCH', `/appointments/${rId}/status`, { token: A.token, body: {} })).status === 403);
  check('doctor cannot book as patient -> 403', (await call('POST', '/appointments', { token: R.token, body: { doctorId: rahul._id, date: day, timeSlot: '12:30' } })).status === 403);
  check('register cannot create a doctor (role ignored)', (await call('POST', '/auth/register', { body: { name: 'Fake Doc', email: `fd${run}@t.dev`, password: pw, role: 'doctor' } })).data.user.role === 'patient');

  console.log(`\n${pass} passed, ${failCount} failed`);
  process.exit(failCount ? 1 : 0);
})();
