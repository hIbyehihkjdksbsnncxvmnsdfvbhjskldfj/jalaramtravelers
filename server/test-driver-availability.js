/**
 * Automated Verification Script for Driver Availability & Date-Range Assignment
 * Tests all 10 user requirements & edge cases against both logic & API/database.
 */
const { doDateRangesOverlap, getEffectiveDateRange } = require('./utils/dateUtils');
const http = require('http');

// Helper to make HTTP requests to local API
function apiRequest(method, path, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, 'http://localhost:5000');
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method: method,
      headers: {
        'Content-Type': 'application/json',
        ...headers
      }
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          resolve({ status: res.statusCode, data: json });
        } catch (e) {
          resolve({ status: res.statusCode, raw: data });
        }
      });
    });

    req.on('error', reject);
    if (body) {
      req.write(JSON.stringify(body));
    }
    req.end();
  });
}

async function runTests() {
  console.log('====================================================');
  console.log('--- JALARAM TRAVELERS: DRIVER AVAILABILITY TESTS ---');
  console.log('====================================================\n');

  let passed = 0;
  let total = 0;

  function assert(condition, testName, details = '') {
    total++;
    if (condition) {
      console.log(`[PASS] ${testName}`);
      passed++;
    } else {
      console.error(`[FAIL] ${testName} - ${details}`);
    }
  }

  // --- LOGIC CHECKS (TESTS 1 to 7) ---
  console.log('--- PART 1: DATE OVERLAP LOGIC (TESTS 1 - 7) ---');

  // TEST 1: Driver A on 20 Oct -> 23 Oct, Requested: 15 Oct -> 18 Oct
  {
    const existing = getEffectiveDateRange('2026-10-20', '2026-10-23');
    const req = getEffectiveDateRange('2026-10-15', '2026-10-18');
    const overlap = doDateRangesOverlap(existing.startDate, existing.endDate, req.startDate, req.endDate);
    assert(!overlap, 'TEST 1: 15-18 Oct vs 20-23 Oct -> Driver AVAILABLE', `overlap=${overlap}`);
  }

  // TEST 2: Driver A on 20 Oct -> 23 Oct, Requested: 20 Oct -> 23 Oct
  {
    const existing = getEffectiveDateRange('2026-10-20', '2026-10-23');
    const req = getEffectiveDateRange('2026-10-20', '2026-10-23');
    const overlap = doDateRangesOverlap(existing.startDate, existing.endDate, req.startDate, req.endDate);
    assert(overlap, 'TEST 2: 20-23 Oct vs 20-23 Oct -> Driver UNAVAILABLE', `overlap=${overlap}`);
  }

  // TEST 3: Driver A on 20 Oct -> 23 Oct, Requested: 21 Oct -> 22 Oct
  {
    const existing = getEffectiveDateRange('2026-10-20', '2026-10-23');
    const req = getEffectiveDateRange('2026-10-21', '2026-10-22');
    const overlap = doDateRangesOverlap(existing.startDate, existing.endDate, req.startDate, req.endDate);
    assert(overlap, 'TEST 3: 21-22 Oct vs 20-23 Oct -> Driver UNAVAILABLE', `overlap=${overlap}`);
  }

  // TEST 4: Driver A on 20 Oct -> 23 Oct, Requested: 24 Oct -> 27 Oct
  {
    const existing = getEffectiveDateRange('2026-10-20', '2026-10-23');
    const req = getEffectiveDateRange('2026-10-24', '2026-10-27');
    const overlap = doDateRangesOverlap(existing.startDate, existing.endDate, req.startDate, req.endDate);
    assert(!overlap, 'TEST 4: 24-27 Oct vs 20-23 Oct -> Driver AVAILABLE', `overlap=${overlap}`);
  }

  // TEST 5: Driver A on 20 Oct -> 23 Oct, Requested: 30 Oct -> 2 Nov
  {
    const existing = getEffectiveDateRange('2026-10-20', '2026-10-23');
    const req = getEffectiveDateRange('2026-10-30', '2026-11-02');
    const overlap = doDateRangesOverlap(existing.startDate, existing.endDate, req.startDate, req.endDate);
    assert(!overlap, 'TEST 5: 30 Oct - 2 Nov vs 20-23 Oct -> Driver AVAILABLE', `overlap=${overlap}`);
  }

  // TEST 6: Driver A on 20 Oct -> 23 Oct, Requested: 22 Oct -> 25 Oct
  {
    const existing = getEffectiveDateRange('2026-10-20', '2026-10-23');
    const req = getEffectiveDateRange('2026-10-22', '2026-10-25');
    const overlap = doDateRangesOverlap(existing.startDate, existing.endDate, req.startDate, req.endDate);
    assert(overlap, 'TEST 6: 22-25 Oct vs 20-23 Oct -> Driver UNAVAILABLE', `overlap=${overlap}`);
  }

  // TEST 7: Multiple trips: 10-12, 15-18, 20-23 Oct, Requested: 25-28 Oct
  {
    const trips = [
      getEffectiveDateRange('2026-10-10', '2026-10-12'),
      getEffectiveDateRange('2026-10-15', '2026-10-18'),
      getEffectiveDateRange('2026-10-20', '2026-10-23')
    ];
    const req = getEffectiveDateRange('2026-10-25', '2026-10-28');
    const anyOverlap = trips.some(t => doDateRangesOverlap(t.startDate, t.endDate, req.startDate, req.endDate));
    assert(!anyOverlap, 'TEST 7: Multi-trip driver vs 25-28 Oct -> Driver AVAILABLE', `anyOverlap=${anyOverlap}`);
  }

  // BONUS EDGE CASE: Back-to-back checkout boundary (20-23 Oct vs 23-25 Oct)
  {
    const existing = getEffectiveDateRange('2026-10-20', '2026-10-23');
    const req = getEffectiveDateRange('2026-10-23', '2026-10-25');
    const overlap = doDateRangesOverlap(existing.startDate, existing.endDate, req.startDate, req.endDate);
    assert(!overlap, 'BONUS: Back-to-back boundary 23 Oct checkout -> Driver AVAILABLE', `overlap=${overlap}`);
  }

  console.log('\n--- PART 2: DATABASE & API INTEGRATION (TESTS 8 - 10) ---');

  const { query, pool } = require('./config/db');
  const jwt = require('jsonwebtoken');
  const { JWT_SECRET } = require('./middleware/authMiddleware');

  try {
    // Generate valid admin token for API calls
    const adminRows = await query("SELECT admin_id FROM admins LIMIT 1");
    let adminId = adminRows[0]?.admin_id;
    if (!adminId) {
      const insAdm = await query("INSERT INTO admins (username, password) VALUES ('testadmin', 'testpass')");
      adminId = insAdm.insertId;
    }
    const token = jwt.sign({ admin_id: adminId, username: 'testadmin' }, JWT_SECRET, { expiresIn: '1h' });
    const authHeader = { Authorization: `Bearer ${token}` };

    // Setup test driver: "Test Driver A"
    const driverRes = await query("SELECT driver_id, driver_name FROM drivers WHERE phone = '9999900001'");
    let testDriverId;
    if (driverRes.length === 0) {
      const insertD = await query(
        "INSERT INTO drivers (driver_name, phone, license_number, address, status, availability) VALUES (?, ?, ?, ?, 'Active', 'Available')",
        ['Test Driver A', '9999900001', 'GJ-01-TEST9999', 'Test City']
      );
      testDriverId = insertD.insertId;
    } else {
      testDriverId = driverRes[0].driver_id;
      await query("UPDATE drivers SET status = 'Active', availability = 'Available' WHERE driver_id = ?", [testDriverId]);
    }

    // Clean up any old test bookings for this driver
    await query("DELETE FROM bookings WHERE customer_name LIKE 'Test Avail%' OR customer_name = 'Test Double Book'");

    // Fetch an existing taxi
    const taxiRows = await query("SELECT taxi_id FROM taxis LIMIT 1");
    const testTaxiId = taxiRows[0]?.taxi_id || 1;

    // Create Booking 1: 2026-10-20 to 2026-10-23, status Confirmed with Test Driver A
    const b1 = await query(`
      INSERT INTO bookings (
        taxi_id, driver_id, customer_name, phone, pickup_location, drop_location,
        trip_type, booking_date, end_date, booking_time, passengers, total_amount, status
      ) VALUES (?, ?, 'Test Avail Customer 1', '9876543210', 'Ahmedabad', 'Surat',
                'One Way', '2026-10-20', '2026-10-23', '10:00:00', 3, 3500.00, 'Confirmed')
    `, [testTaxiId, testDriverId]);
    const booking1Id = b1.insertId;

    // Verify Available Drivers via API for non-overlapping dates: 15-18 Oct
    const availRes1 = await apiRequest('GET', `/api/drivers/available?start_date=2026-10-15&end_date=2026-10-18`, null, authHeader);
    const drivers1 = availRes1.data?.data?.drivers || [];
    const isDriverAInAvail1 = drivers1.some(d => d.driver_id === testDriverId);
    assert(isDriverAInAvail1, 'API: Driver A is returned in /api/drivers/available for 15-18 Oct (non-overlapping)');

    // Verify Available Drivers via API for overlapping dates: 20-23 Oct
    const availRes2 = await apiRequest('GET', `/api/drivers/available?start_date=2026-10-20&end_date=2026-10-23`, null, authHeader);
    const drivers2 = availRes2.data?.data?.drivers || [];
    const isDriverAInAvail2 = drivers2.some(d => d.driver_id === testDriverId);
    assert(!isDriverAInAvail2, 'API: Driver A is NOT returned in /api/drivers/available for 20-23 Oct (overlapping)');

    // TEST 8: Try assigning Driver A to an overlapping booking through the API directly.
    // Create Booking 2: 2026-10-21 to 2026-10-22, status Pending
    const b2 = await query(`
      INSERT INTO bookings (
        taxi_id, customer_name, phone, pickup_location, drop_location,
        trip_type, booking_date, end_date, booking_time, passengers, total_amount, status
      ) VALUES (?, 'Test Double Book', '9876543210', 'Ahmedabad', 'Rajkot',
                'Round Trip', '2026-10-21', '2026-10-22', '09:00:00', 2, 4000.00, 'Pending')
    `, [testTaxiId]);
    const booking2Id = b2.insertId;

    // Attempt to confirm booking 2 with Driver A (overlapping!)
    const confirmRes = await apiRequest('PATCH', `/api/bookings/${booking2Id}/confirm`, {
      driver_id: testDriverId
    }, authHeader);

    const isRejectedWithCorrectMessage =
      confirmRes.status === 400 &&
      confirmRes.data?.message === 'Driver is already assigned to another trip during these dates.';

    assert(
      isRejectedWithCorrectMessage,
      'TEST 8: Direct API assignment to overlapping trip is rejected with 400 & exact error message',
      `status=${confirmRes.status}, message=${confirmRes.data?.message}`
    );

    // TEST 9: Cancel an existing driver booking -> That cancelled booking no longer blocks the driver
    // Set Booking 1 to Cancelled
    await query("UPDATE bookings SET status = 'Cancelled' WHERE booking_id = ?", [booking1Id]);

    const availResAfterCancel = await apiRequest('GET', `/api/drivers/available?start_date=2026-10-20&end_date=2026-10-23`, null, authHeader);
    const driversAfterCancel = availResAfterCancel.data?.data?.drivers || [];
    const isDriverAAvailAfterCancel = driversAfterCancel.some(d => d.driver_id === testDriverId);

    assert(
      isDriverAAvailAfterCancel,
      'TEST 9: Cancelled booking releases driver; Driver A is now AVAILABLE for 20-23 Oct'
    );

    // TEST 10: Refresh the admin Driver Management page (dynamic calculation)
    // Query /api/drivers without permanent false status
    const driverListRes = await apiRequest('GET', '/api/drivers', null, authHeader);
    const allDrivers = driverListRes.data?.data?.drivers || [];
    const foundDriverA = allDrivers.find(d => d.driver_id === testDriverId);

    assert(
      foundDriverA && foundDriverA.availability === 'Available',
      'TEST 10: Driver Management page calculates availability dynamically, not stuck in false/Unavailable'
    );

    // Clean up test data
    await query("DELETE FROM bookings WHERE booking_id IN (?, ?)", [booking1Id, booking2Id]);
    await query("DELETE FROM drivers WHERE driver_id = ?", [testDriverId]);

  } catch (err) {
    console.error('Error during DB/API test execution:', err);
  } finally {
    await pool.end();
  }

  console.log('\n====================================================');
  console.log(`SUMMARY: ${passed} / ${total} TESTS PASSED`);
  console.log('====================================================');
}

runTests();
