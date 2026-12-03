const http = require('http');
const app = require('./app');
const { initDatabase, query, pool } = require('./config/db');

let passed = 0;
let failed = 0;

function assert(cond, msg) {
  if (cond) {
    console.log(`  ✅ PASS: ${msg}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${msg}`);
    failed++;
  }
}

function request(server, path, options = {}) {
  const port = server.address().port;
  return new Promise((resolve, reject) => {
    const req = http.request(`http://127.0.0.1:${port}${path}`, options, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(data) });
        } catch {
          resolve({ status: res.statusCode, body: data });
        }
      });
    });
    req.on('error', reject);
    if (options.body) req.write(options.body);
    req.end();
  });
}

(async () => {
  await initDatabase();
  const server = http.createServer(app);
  await new Promise((res) => server.listen(0, res));

  const createdBookingIds = [];
  const createdTaxiIds = [];
  const createdCatIds = [];
  let testDriverId = null;

  try {
    const loginRes = await request(server, '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'admin123' })
    });
    const token = loginRes.body?.data?.token;
    assert(Boolean(token), 'Admin logged in');

    const drvRes = await request(server, '/api/drivers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        driver_name: 'Calc Test Driver',
        phone: '9876543222',
        license_number: `GJ01CALC${Date.now()}`,
        status: 'Active'
      })
    });
    testDriverId = drvRes.body?.data?.driver?.driver_id;
    assert(Boolean(testDriverId), 'Created test driver');

    // Test 3 different rates, KM values, and chargeable days (plus auto-calculated Dec 10-17 -> 7 days)
    const cases = [
      { rate: 16, km: 200, days: 1, expectedAllowance: 300, expectedTotal: 3500, date: '2027-11-10', end_date: '2027-11-10', trip_type: 'Round Trip', omitDays: true },
      { rate: 21, km: 550.5, days: 3, expectedAllowance: 900, expectedTotal: 12460.5, date: '2027-11-15', trip_type: 'One Way' },
      { rate: 13.5, km: 100, days: 2, expectedAllowance: 600, expectedTotal: 1950, date: '2027-11-20', trip_type: 'One Way' },
      { rate: 16, km: 500, days: 7, expectedAllowance: 2100, expectedTotal: 10100, date: '2026-12-10', end_date: '2026-12-17', trip_type: 'Round Trip', omitDays: true }
    ];

    for (const tc of cases) {
      const catRes = await request(server, '/api/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          brand: 'CalcBrand',
          model: `Rate${tc.rate}-${Date.now()}`,
          seats: 4,
          price_per_km: tc.rate,
          status: 'Active'
        })
      });
      const catId = catRes.body?.data?.category?.category_id;
      createdCatIds.push(catId);

      const taxiRes = await request(server, '/api/taxis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          category_id: catId,
          taxi_name: `Calc Car ${tc.rate}`,
          vehicle_number: `GJ-99-CL-${Math.floor(1000 + Math.random() * 9000)}`,
          brand: 'CalcBrand',
          model: `Rate${tc.rate}`,
          seats: 4,
          price_per_km: tc.rate,
          status: 'Active'
        })
      });
      const taxiId = taxiRes.body?.data?.taxi?.taxi_id;
      createdTaxiIds.push(taxiId);

      const bRes = await request(server, '/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category_id: catId,
          customer_name: `Calc User ${tc.rate}`,
          phone: '9876543210',
          booking_date: tc.date,
          booking_time: '09:00:00',
          ...(tc.end_date ? { end_date: tc.end_date, return_time: '18:00:00' } : {}),
          pickup_location: 'Ahmedabad',
          drop_location: 'Rajkot',
          trip_type: tc.trip_type || 'One Way',
          passengers: 2
        })
      });
      const bookingId = bRes.body?.data?.booking?.booking_id;
      createdBookingIds.push(bookingId);

      const confRes = await request(server, `/api/bookings/${bookingId}/confirm`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ driver_id: testDriverId, taxi_id: taxiId })
      });
      assert(confRes.status === 200, `Confirmed booking #${bookingId} for rate ₹${tc.rate}/km`);

      // Check car & driver schedules while Confirmed
      const taxisSched = await request(server, `/api/taxis?include_schedule=true&start_date=${tc.date}&start_time=10:00:00`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const foundTaxi = (taxisSched.body?.data?.taxis || []).find((t) => t.taxi_id === taxiId);
      assert(
        foundTaxi && foundTaxi.is_available_for_dates === false && foundTaxi.conflicting_bookings?.length === 1 && foundTaxi.upcoming_bookings?.length === 1,
        `Car schedule & conflict detected for taxi #${taxiId} on ${tc.date}`
      );

      const drvsSched = await request(server, `/api/drivers?include_schedule=true&start_date=${tc.date}&start_time=10:00:00`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const foundDrv = (drvsSched.body?.data?.drivers || []).find((d) => d.driver_id === testDriverId);
      assert(
        foundDrv && foundDrv.is_available === false && foundDrv.upcoming_bookings?.length >= 1,
        `Driver schedule & conflict detected on ${tc.date}`
      );

      // Invalid completion (0 KM) rejected
      const badComplete = await request(server, `/api/bookings/${bookingId}/complete`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ actual_km: 0, chargeable_days: tc.days })
      });
      assert(badComplete.status === 400, `Invalid actual_km=0 rejected with 400`);

      // Valid completion (tests auto-calculated chargeable_days when omitDays is true)
      const compRes = await request(server, `/api/bookings/${bookingId}/complete`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(tc.omitDays ? { actual_km: tc.km } : { actual_km: tc.km, chargeable_days: tc.days })
      });
      assert(
        compRes.status === 200 &&
          Number(compRes.body?.data?.driver_allowance) === tc.expectedAllowance &&
          Number(compRes.body?.data?.total_amount) === tc.expectedTotal,
        `Completed #${bookingId}: ${tc.km}km × ₹${tc.rate} + ${tc.days}d × ₹300 = ₹${tc.expectedTotal}`
      );

      // Verify saved in DB via GET /api/bookings/:id
      const getB = await request(server, `/api/bookings/${bookingId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const saved = getB.body?.data?.booking;
      assert(
        Number(saved?.distance_km) === tc.km &&
          Number(saved?.chargeable_days) === tc.days &&
          Number(saved?.driver_allowance) === tc.expectedAllowance &&
          Number(saved?.total_amount) === tc.expectedTotal,
        `Saved DB values match for #${bookingId}`
      );

      // Duplicate completion prevented
      const dupComp = await request(server, `/api/bookings/${bookingId}/complete`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ actual_km: tc.km, chargeable_days: tc.days })
      });
      assert(dupComp.status === 400, `Duplicate completion prevented for #${bookingId} (400)`);
    }
  } finally {
    for (const id of createdBookingIds) {
      if (id) await query('DELETE FROM bookings WHERE booking_id = ?', [id]).catch(() => {});
    }
    for (const id of createdTaxiIds) {
      if (id) await query('DELETE FROM taxis WHERE taxi_id = ?', [id]).catch(() => {});
    }
    if (testDriverId) await query('DELETE FROM drivers WHERE driver_id = ?', [testDriverId]).catch(() => {});
    for (const id of createdCatIds) {
      if (id) await query('DELETE FROM vehicle_categories WHERE category_id = ?', [id]).catch(() => {});
    }
    await new Promise((res) => server.close(res));
    if (pool && pool.end) await pool.end();
  }

  console.log(`\nCALCULATOR & SCHEDULE TESTS: ${passed} PASSED, ${failed} FAILED`);
  process.exit(failed > 0 ? 1 : 0);
})();
