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
  let testCatId = null;
  let testTaxiId = null;
  let testDriverId = null;

  try {
    const loginRes = await request(server, '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'admin123' })
    });
    const token = loginRes.body?.data?.token;
    assert(Boolean(token), 'Admin authenticated for availability tests');

    // Setup isolated test category (1 car), 1 physical car, 1 driver
    const catRes = await request(server, '/api/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        brand: 'TestBrand',
        model: `AvailModel-${Date.now()}`,
        seats: 4,
        price_per_km: 15,
        status: 'Active'
      })
    });
    testCatId = catRes.body?.data?.category?.category_id;

    const taxiRes = await request(server, '/api/taxis', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        category_id: testCatId,
        taxi_name: 'Test Availability Car',
        vehicle_number: `GJ-99-AV-${Math.floor(1000 + Math.random() * 9000)}`,
        brand: 'TestBrand',
        model: 'AvailModel',
        seats: 4,
        price_per_km: 15,
        status: 'Active'
      })
    });
    testTaxiId = taxiRes.body?.data?.taxi?.taxi_id;

    const drvRes = await request(server, '/api/drivers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        driver_name: 'Test Availability Driver',
        phone: '9876543211',
        license_number: `GJ01AV${Date.now()}`,
        status: 'Active'
      })
    });
    testDriverId = drvRes.body?.data?.driver?.driver_id;

    assert(testCatId && testTaxiId && testDriverId, 'Created isolated test category, car, and driver');

    // Validation tests: Past pickup rejected, Return before pickup rejected
    const pastRes = await request(server, '/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        category_id: testCatId,
        customer_name: 'Past Test',
        phone: '9876543210',
        booking_date: '2020-01-01',
        booking_time: '09:00:00',
        pickup_location: 'A',
        drop_location: 'B',
        trip_type: 'One Way',
        passengers: 2
      })
    });
    assert(pastRes.status === 400, 'Past pickup date/time is rejected (400)');

    const badReturnRes = await request(server, '/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        category_id: testCatId,
        customer_name: 'Bad Return Test',
        phone: '9876543210',
        booking_date: '2027-12-10',
        booking_time: '14:00:00',
        end_date: '2027-12-10',
        return_time: '10:00:00',
        pickup_location: 'A',
        drop_location: 'B',
        trip_type: 'Round Trip',
        passengers: 2
      })
    });
    assert(badReturnRes.status === 400, 'Return date/time before pickup date/time is rejected (400)');

    // Scenario 5: Pending booking must NOT block car or driver
    const pendingRes = await request(server, '/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        category_id: testCatId,
        customer_name: 'Pending Trip',
        phone: '9876543210',
        booking_date: '2027-12-10',
        booking_time: '09:00:00',
        end_date: '2027-12-12',
        return_time: '18:00:00',
        pickup_location: 'Ahmedabad',
        drop_location: 'Dwarka',
        trip_type: 'Round Trip',
        passengers: 3
      })
    });
    const pendingId = pendingRes.body?.data?.booking?.booking_id;
    createdBookingIds.push(pendingId);
    assert(pendingRes.status === 201, 'Created Pending booking for Dec 10 - Dec 12');

    // While still Pending, check Dec 11 availability -> must still be available
    const catWhilePending = await request(server, `/api/categories?available_only=true&date=2027-12-11&start_time=10:00:00`);
    const foundCatPending = (catWhilePending.body?.data?.categories || []).find((c) => c.category_id === testCatId);
    assert(foundCatPending?.is_available_for_dates === true, 'Scenario 5: Pending booking does NOT block car on Dec 11');

    // Confirm Dec 10 - Dec 12 booking
    const confirmMain = await request(server, `/api/bookings/${pendingId}/confirm`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ driver_id: testDriverId, taxi_id: testTaxiId })
    });
    assert(confirmMain.status === 200, 'Confirmed Dec 10 - Dec 12 booking');

    // Scenario 1: Car booked Dec 10-12 MUST be available on Dec 8
    const catDec8 = await request(server, `/api/categories?available_only=true&date=2027-12-08&start_time=09:00:00`);
    const foundDec8 = (catDec8.body?.data?.categories || []).find((c) => c.category_id === testCatId);
    assert(foundDec8?.is_available_for_dates === true, 'Scenario 1: Car booked Dec 10-12 is available on Dec 8');

    // Scenario 2: Same car MUST NOT be available on Dec 11
    const catDec11 = await request(server, `/api/categories?available_only=true&date=2027-12-11&start_time=10:00:00`);
    const foundDec11 = (catDec11.body?.data?.categories || []).find((c) => c.category_id === testCatId);
    assert(foundDec11?.is_available_for_dates === false, 'Scenario 2: Car booked Dec 10-12 is NOT available on Dec 11');

    // Scenario 3: Car MUST become available after Dec 12 18:00 (e.g. Dec 13)
    const catDec13 = await request(server, `/api/categories?available_only=true&date=2027-12-13&start_time=09:00:00`);
    const foundDec13 = (catDec13.body?.data?.categories || []).find((c) => c.category_id === testCatId);
    assert(foundDec13?.is_available_for_dates === true, 'Scenario 3: Car becomes available after trip ends (Dec 13)');

    // Scenario 4: Driver follows same rules (available Dec 8, busy Dec 11, available Dec 13)
    const drvDec8 = await request(server, `/api/drivers?available_only=true&start_date=2027-12-08&start_time=09:00:00`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    assert((drvDec8.body?.data?.drivers || []).some((d) => d.driver_id === testDriverId), 'Scenario 4a: Driver is available on Dec 8');

    const drvDec11 = await request(server, `/api/drivers?available_only=true&start_date=2027-12-11&start_time=10:00:00`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    assert(!(drvDec11.body?.data?.drivers || []).some((d) => d.driver_id === testDriverId), 'Scenario 4b: Driver is NOT available on Dec 11');

    const drvDec13 = await request(server, `/api/drivers?available_only=true&start_date=2027-12-13&start_time=09:00:00`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    assert((drvDec13.body?.data?.drivers || []).some((d) => d.driver_id === testDriverId), 'Scenario 4c: Driver is available on Dec 13');

    // Scenario 7: Same-day trips with non-overlapping times allowed (Dec 15 08:00-11:00 vs 14:00-17:00)
    const sameDay1 = await request(server, '/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        category_id: testCatId,
        customer_name: 'Morning Trip',
        phone: '9876543210',
        booking_date: '2027-12-15',
        booking_time: '08:00:00',
        end_date: '2027-12-15',
        return_time: '11:00:00',
        pickup_location: 'A',
        drop_location: 'B',
        trip_type: 'Round Trip',
        passengers: 2
      })
    });
    const sd1Id = sameDay1.body?.data?.booking?.booking_id;
    createdBookingIds.push(sd1Id);
    const confirmSd1 = await request(server, `/api/bookings/${sd1Id}/confirm`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ driver_id: testDriverId, taxi_id: testTaxiId })
    });
    assert(confirmSd1.status === 200, 'Confirmed morning same-day trip (Dec 15 08:00-11:00)');

    const sameDay2 = await request(server, '/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        category_id: testCatId,
        customer_name: 'Afternoon Trip',
        phone: '9876543210',
        booking_date: '2027-12-15',
        booking_time: '14:00:00',
        end_date: '2027-12-15',
        return_time: '17:00:00',
        pickup_location: 'C',
        drop_location: 'D',
        trip_type: 'Round Trip',
        passengers: 2
      })
    });
    const sd2Id = sameDay2.body?.data?.booking?.booking_id;
    createdBookingIds.push(sd2Id);
    const confirmSd2 = await request(server, `/api/bookings/${sd2Id}/confirm`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ driver_id: testDriverId, taxi_id: testTaxiId })
    });
    assert(confirmSd2.status === 200, 'Scenario 7: Same-day non-overlapping afternoon trip (14:00-17:00) allowed & confirmed');

    // Scenario 9: Simultaneous confirmation requests must NOT double-book
    const sim1 = await request(server, '/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        category_id: testCatId,
        customer_name: 'Concurrent 1',
        phone: '9876543210',
        booking_date: '2027-12-20',
        booking_time: '09:00:00',
        pickup_location: 'A',
        drop_location: 'B',
        trip_type: 'One Way',
        passengers: 2
      })
    });
    const sim2 = await request(server, '/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        category_id: testCatId,
        customer_name: 'Concurrent 2',
        phone: '9876543210',
        booking_date: '2027-12-20',
        booking_time: '10:00:00',
        pickup_location: 'A',
        drop_location: 'B',
        trip_type: 'One Way',
        passengers: 2
      })
    });
    const sim1Id = sim1.body?.data?.booking?.booking_id;
    const sim2Id = sim2.body?.data?.booking?.booking_id;
    createdBookingIds.push(sim1Id, sim2Id);

    const [r1, r2] = await Promise.all([
      request(server, `/api/bookings/${sim1Id}/confirm`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ driver_id: testDriverId, taxi_id: testTaxiId })
      }),
      request(server, `/api/bookings/${sim2Id}/confirm`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ driver_id: testDriverId, taxi_id: testTaxiId })
      })
    ]);
    const okCount = [r1, r2].filter((r) => r.status === 200).length;
    const failCount = [r1, r2].filter((r) => r.status === 400).length;
    assert(okCount === 1 && failCount === 1, `Scenario 9: Simultaneous confirmations serialized (1 succeeded, 1 blocked with 400)`);

    // Scenario 6: Cancel confirmed booking releases car & driver
    const cancelRes = await request(server, `/api/bookings/${pendingId}/cancel`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ admin_note: 'Test release' })
    });
    assert(cancelRes.status === 200, 'Cancelled Dec 10-12 booking');

    const catDec11AfterCancel = await request(server, `/api/categories?available_only=true&date=2027-12-11&start_time=10:00:00`);
    const foundDec11After = (catDec11AfterCancel.body?.data?.categories || []).find((c) => c.category_id === testCatId);
    assert(foundDec11After?.is_available_for_dates === true, 'Scenario 6: Cancelled booking releases car on Dec 11');

    // Availability calendar endpoint test
    const calRes = await request(server, `/api/dashboard/availability?date=2027-12-15`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    assert(calRes.status === 200 && Array.isArray(calRes.body?.data?.cars) && Array.isArray(calRes.body?.data?.drivers), 'GET /api/dashboard/availability returns cars, drivers, and bookings');
  } finally {
    // Cleanup temporary test rows
    for (const id of createdBookingIds) {
      if (id) await query('DELETE FROM bookings WHERE booking_id = ?', [id]).catch(() => {});
    }
    if (testTaxiId) await query('DELETE FROM taxis WHERE taxi_id = ?', [testTaxiId]).catch(() => {});
    if (testDriverId) await query('DELETE FROM drivers WHERE driver_id = ?', [testDriverId]).catch(() => {});
    if (testCatId) await query('DELETE FROM vehicle_categories WHERE category_id = ?', [testCatId]).catch(() => {});
    await new Promise((res) => server.close(res));
    if (pool && pool.end) await pool.end();
  }

  console.log(`\nAVAILABILITY TESTS: ${passed} PASSED, ${failed} FAILED`);
  process.exit(failed > 0 ? 1 : 0);
})();
