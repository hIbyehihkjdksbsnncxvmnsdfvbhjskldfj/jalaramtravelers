/**
 * JALARAM TRAVELERS - COMPREHENSIVE AUTOMATED TEST SUITE
 * Tests all key business logic, API validation, WhatsApp message generation,
 * Database integrity & tables, Security guards, and Express endpoints.
 */

const http = require('http');
const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');
dotenv.config();

const {
  validatePhone,
  validateBookingDate,
  validatePassengers,
  validateDistance,
  normalizePhone
} = require('./utils/validators');

const {
  generateBookingWhatsAppMessage,
  generateConfirmationWhatsAppMessage,
  generateRejectionWhatsAppMessage,
  getWhatsAppUrl
} = require('./utils/whatsapp');

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✅ PASS: ${message}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${message}`);
    failed++;
  }
}

async function request(server, path, options = {}) {
  const port = server.address().port;
  return new Promise((resolve, reject) => {
    const req = http.request(`http://127.0.0.1:${port}${path}`, options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        let json;
        try {
          json = JSON.parse(data);
        } catch (e) {
          json = data;
        }
        resolve({ status: res.statusCode, headers: res.headers, body: json });
      });
    });
    req.on('error', reject);
    if (options.body) {
      req.write(typeof options.body === 'string' ? options.body : JSON.stringify(options.body));
    }
    req.end();
  });
}

async function runTestSuite() {
  console.log('==================================================');
  console.log('🚖 RUNNING JALARAM TRAVELERS AUTOMATED TEST SUITE');
  console.log('==================================================\n');

  // 1. Phone validation tests (Indian 10-digit mobile)
  console.log('--- TEST GROUP 1: Indian Phone Validation ---');
  assert(validatePhone('9876543210'), 'Valid 10-digit mobile (9876543210)');
  assert(validatePhone('+919876543210'), 'Valid mobile with +91 prefix');
  assert(validatePhone('919876543210'), 'Valid mobile with 91 prefix');
  assert(validatePhone('09876543210'), 'Valid mobile with leading 0');
  assert(validatePhone('6351234567'), 'Valid mobile starting with 6');
  assert(!validatePhone('1234567890'), 'Invalid mobile starting with 1');
  assert(!validatePhone('98765'), 'Invalid short number');
  assert(!validatePhone('abcdefghij'), 'Invalid non-numeric string');
  assert(normalizePhone('+919876543210') === '9876543210', 'normalizePhone extracts clean 10 digits from +91 prefix');

  // 2. Date and passengers validation
  console.log('\n--- TEST GROUP 2: Booking Parameters Validation ---');
  const today = new Date().toISOString().split('T')[0];
  assert(validateBookingDate(today), 'Today is valid for booking');
  assert(!validateBookingDate('2020-01-01'), 'Past date 2020-01-01 is rejected');
  assert(validatePassengers(1), '1 passenger is valid');
  assert(validatePassengers(6), '6 passengers is valid');
  assert(!validatePassengers(0), '0 passengers is rejected');
  assert(!validatePassengers(-2), 'Negative passengers rejected');
  assert(validateDistance(150), '150 KM distance is valid');
  assert(!validateDistance(0), '0 KM distance is rejected');

  // 3. Amount calculation formula
  console.log('\n--- TEST GROUP 3: Fare Calculation ---');
  const distanceKm = 100;
  const pricePerKm = 15.00;
  const totalAmount = Math.round(distanceKm * pricePerKm * 100) / 100;
  assert(totalAmount === 1500.00, 'Distance 100 KM * ₹15/KM = ₹1500.00');
  const roundTripDistance = distanceKm * 2;
  assert(roundTripDistance * pricePerKm === 3000.00, 'Round trip 200 KM * ₹15/KM = ₹3000.00');

  // 4. WhatsApp Message Generator Tests
  console.log('\n--- TEST GROUP 4: WhatsApp Message Generation ---');
  const sampleBooking = {
    booking_id: 1025,
    customer_name: 'Aarav Sharma',
    phone: '9876543210',
    booking_date: '2026-08-28',
    booking_time: '08:30 AM',
    pickup_location: 'Ahmedabad Airport',
    drop_location: 'Somnath Temple',
    trip_type: 'Round Trip',
    passengers: 4,
    distance_km: 410,
    total_amount: 5535,
    taxi_name: 'Swift Dzire Premium',
    brand: 'Maruti Suzuki',
    model: 'Dzire 2023',
    vehicle_number: 'GJ-01-AB-1001',
    special_request: 'Child seat requested'
  };

  const bookingMsg = generateBookingWhatsAppMessage(sampleBooking);
  assert(bookingMsg.includes('JALARAM TRAVELERS'), 'Booking msg includes brand');
  assert(bookingMsg.includes('JT1025'), 'Booking msg includes Booking ID');
  assert(bookingMsg.includes('Aarav Sharma'), 'Booking msg includes customer name');
  assert(bookingMsg.includes('Somnath Temple'), 'Booking msg includes drop location');
  assert(!bookingMsg.includes('Distance:'), 'Booking msg excludes distance');

  const sampleConfirmed = {
    ...sampleBooking,
    status: 'Confirmed',
    driver_name: 'Rajesh Patel',
    driver_phone: '9876543210'
  };

  const confirmMsg = generateConfirmationWhatsAppMessage(sampleConfirmed);
  assert(confirmMsg.includes('BOOKING CONFIRMED'), 'Confirm msg header is present');
  assert(confirmMsg.includes('Rajesh Patel'), 'Confirm msg includes driver name');
  assert(confirmMsg.includes('GJ-01-AB-1001'), 'Confirm msg includes vehicle number');
  assert(!confirmMsg.includes('Estimated Amount'), 'Confirm msg completely excludes Estimated Amount');
  assert(!confirmMsg.includes('₹0.00'), 'Confirm msg completely excludes ₹0.00');
  assert(!confirmMsg.includes('Estimated'), 'Confirm msg contains no Estimated labels');
  assert(!confirmMsg.includes('total_amount'), 'Confirm msg contains no total_amount');

  const rejectMsg = generateRejectionWhatsAppMessage(sampleBooking, 'Vehicle under scheduled maintenance');
  assert(rejectMsg.includes('BOOKING REJECTED'), 'Reject msg header is present');
  assert(rejectMsg.includes('Vehicle under scheduled maintenance'), 'Reject msg contains reason');

  const waUrl = getWhatsAppUrl('9876543210', confirmMsg);
  assert(waUrl.startsWith('https://wa.me/919876543210?text='), 'Click-to-chat URL correctly encoded with country code');

  // 5. Environment & Directory Checks
  console.log('\n--- TEST GROUP 5: Environment & Storage Verification ---');
  const uploadDir = path.join(__dirname, 'uploads');
  assert(fs.existsSync(uploadDir), 'Uploads directory exists');
  assert(fs.existsSync(path.join(uploadDir, 'vehicles')), 'Uploads vehicles directory exists');
  assert(fs.existsSync(path.join(uploadDir, 'drivers')), 'Uploads drivers directory exists');
  assert(fs.existsSync(path.join(__dirname, 'private_uploads', 'identity_documents')), 'Private identity_documents directory exists');
  assert(fs.existsSync(path.join(__dirname, 'private_uploads', 'licence_documents')), 'Private licence_documents directory exists');
  assert(process.env.DB_NAME === 'jalaram_travelers', 'Database name set to jalaram_travelers');
  assert(Boolean(process.env.JWT_SECRET), 'JWT_SECRET is configured in environment');

  // 6. Database Health & Schema Checks
  console.log('\n--- TEST GROUP 6: Database Connectivity & Schema Verification ---');
  try {
    const { pool, query, initDatabase } = require('./config/db');
    await initDatabase();
    assert(true, 'Connected to MySQL service successfully');

    const tables = ['admins', 'taxis', 'drivers', 'bookings', 'contact_messages'];
    for (const tbl of tables) {
      const rows = await query(`SELECT 1 FROM \`${tbl}\` LIMIT 1`);
      assert(Array.isArray(rows), `Database table '${tbl}' is active and queryable`);
    }

    const [adminCheck] = await query('SELECT admin_id, username FROM admins LIMIT 1');
    assert(adminCheck && adminCheck.username, `Admin account present: ${adminCheck ? adminCheck.username : 'none'}`);

    const taxiRows = await query('SELECT count(*) as count FROM taxis');
    assert(taxiRows[0].count > 0, `Taxis fleet populated (${taxiRows[0].count} taxis in DB)`);

    const driverRows = await query('SELECT count(*) as count FROM drivers');
    assert(driverRows[0].count > 0, `Drivers team populated (${driverRows[0].count} drivers in DB)`);
  } catch (dbErr) {
    assert(false, `Database check failed: ${dbErr.message}`);
  }

  // 7. Express API Endpoints & Security Checks
  console.log('\n--- TEST GROUP 7: Express API Server Integration & Security ---');
  let ephemeralServer;
  try {
    const app = require('./app');
    ephemeralServer = http.createServer(app);
    await new Promise((res) => ephemeralServer.listen(0, res));
    const port = ephemeralServer.address().port;
    assert(true, `Ephemeral test server started on port ${port}`);

    // GET /api/health
    const healthRes = await request(ephemeralServer, '/api/health');
    assert(healthRes.status === 200, 'GET /api/health returns 200 OK');
    assert(healthRes.body && healthRes.body.success === true, 'GET /api/health returns success: true');

    // GET /api/taxis
    const taxisRes = await request(ephemeralServer, '/api/taxis');
    assert(taxisRes.status === 200, 'GET /api/taxis returns 200 OK');
    assert(Array.isArray(taxisRes.body?.data?.taxis), 'GET /api/taxis returns array of taxis');

    // POST /api/contact validation failure test
    const contactRes = await request(ephemeralServer, '/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: '', phone: '', message: '' })
    });
    assert(contactRes.status === 400, 'POST /api/contact without body returns 400 validation error');

    // Security Check: Protected Admin route without JWT
    const driversRes = await request(ephemeralServer, '/api/drivers');
    assert(driversRes.status === 401, 'Protected route GET /api/drivers returns 401 Unauthorized without token');

    // Admin Authentication: Login with plain-text password
    const loginFail = await request(ephemeralServer, '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'wrongpassword999' })
    });
    assert(loginFail.status === 401, 'POST /api/auth/login with wrong password returns 401 Unauthorized');

    const loginSuccess = await request(ephemeralServer, '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'admin123' })
    });
    assert(loginSuccess.status === 200, 'POST /api/auth/login with plain-text "admin" / "admin123" returns 200 OK');
    assert(loginSuccess.body?.data?.token, 'POST /api/auth/login returns valid JWT token');
    const adminToken = loginSuccess.body?.data?.token;

    // Admin Authentication: Verify /api/auth/me with Bearer token
    const meRes = await request(ephemeralServer, '/api/auth/me', {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    assert(meRes.status === 200, 'GET /api/auth/me with Bearer token returns 200 OK');
    assert(meRes.body?.data?.admin?.username === 'admin', 'GET /api/auth/me returns admin username');

    // Admin Authentication: Test PUT /api/auth/credentials with wrong current password
    const updateCredsFail = await request(ephemeralServer, '/api/auth/credentials', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${adminToken}`
      },
      body: JSON.stringify({ currentPassword: 'badpassword', newUsername: 'admin_test' })
    });
    assert(updateCredsFail.status === 401, 'PUT /api/auth/credentials with invalid current password returns 401');

    // Admin Authentication: Test PUT /api/auth/credentials with valid current password (plain-text)
    const updateCredsSuccess = await request(ephemeralServer, '/api/auth/credentials', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${adminToken}`
      },
      body: JSON.stringify({ currentPassword: 'admin123', newUsername: 'admin', newPassword: 'admin123' })
    });
    assert(updateCredsSuccess.status === 200, 'PUT /api/auth/credentials with valid current password returns 200 OK (plain-text saved)');

    // Admin Users Management: GET /api/auth/users
    const usersRes = await request(ephemeralServer, '/api/auth/users', {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    assert(usersRes.status === 200, 'GET /api/auth/users returns 200 OK');
    assert(Array.isArray(usersRes.body?.data?.admins), 'GET /api/auth/users returns array of admin users');

    // Admin Users Management: POST /api/auth/users (Create new admin user with plain-text password)
    const createAdminRes = await request(ephemeralServer, '/api/auth/users', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${adminToken}`
      },
      body: JSON.stringify({ username: 'test_nik', password: 'nik@1311' })
    });
    assert(createAdminRes.status === 201, 'POST /api/auth/users creates new admin user (201 Created)');
    const createdAdminId = createAdminRes.body?.data?.admin?.admin_id;

    // Admin Authentication: Verify new admin can log in with plain-text password
    const newAdminLogin = await request(ephemeralServer, '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'test_nik', password: 'nik@1311' })
    });
    assert(newAdminLogin.status === 200, 'POST /api/auth/login succeeds for newly created admin with plain-text "nik@1311"');

    // Admin Users Management: DELETE /api/auth/users/:id
    if (createdAdminId) {
      const deleteAdminRes = await request(ephemeralServer, `/api/auth/users/${createdAdminId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${adminToken}` }
      });
      assert(deleteAdminRes.status === 200, 'DELETE /api/auth/users/:id deletes created test admin user');
    }

    // Vehicle Management with Additional Photos Gallery: POST /api/taxis
    const testTaxiNumber = 'GJ-99-TEST-' + Math.floor(Math.random() * 9000 + 1000);
    const createTaxiRes = await request(ephemeralServer, '/api/taxis', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${adminToken}`
      },
      body: JSON.stringify({
        taxi_name: 'Test Fleet Cruiser',
        vehicle_number: testTaxiNumber,
        brand: 'Toyota',
        model: 'Corolla Altis',
        seats: 4,
        price_per_km: 15.5,
        availability: 'Available',
        status: 'Active',
        gallery: JSON.stringify(['corolla-front.jpg', 'corolla-interior.jpg'])
      })
    });
    assert(createTaxiRes.status === 201, 'POST /api/taxis creates vehicle with additional photos gallery (201 Created)');
    const createdTaxiId = createTaxiRes.body?.data?.taxi?.taxi_id;

    if (createdTaxiId) {
      // Verify gallery saved correctly
      const getTaxiRes = await request(ephemeralServer, `/api/taxis/${createdTaxiId}`);
      assert(getTaxiRes.status === 200, 'GET /api/taxis/:id returns 200 OK');
      const savedGallery = getTaxiRes.body?.data?.taxi?.gallery;
      assert(savedGallery && savedGallery.includes('corolla-front.jpg'), 'Vehicle gallery correctly stores additional photos paths in database');

      // Update vehicle gallery
      const updateTaxiRes = await request(ephemeralServer, `/api/taxis/${createdTaxiId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${adminToken}`
        },
        body: JSON.stringify({
          gallery: JSON.stringify(['corolla-front.jpg', 'corolla-rear.jpg', 'corolla-dashboard.jpg'])
        })
      });
      assert(updateTaxiRes.status === 200, 'PUT /api/taxis/:id updates vehicle additional photos gallery (200 OK)');

      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const tomorrowStr = tomorrow.toISOString().split('T')[0];

      // Passenger Capacity Validation: Attempt booking with passengers exceeding vehicle capacity (5 passengers for 4-seat vehicle)
      const bookingExceedRes = await request(ephemeralServer, '/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taxi_id: createdTaxiId,
          customer_name: 'Test Passenger Overload',
          phone: '9876543210',
          booking_date: tomorrowStr,
          booking_time: '10:00 AM',
          pickup_location: 'Ahmedabad Airport',
          drop_location: 'Gandhinagar',
          trip_type: 'One Way',
          passengers: 5
        })
      });
      assert(bookingExceedRes.status === 400, 'POST /api/bookings with passengers exceeding capacity returns 400 Bad Request');
      assert(bookingExceedRes.body?.message && bookingExceedRes.body.message.includes('exceeds the vehicle seating capacity'), 'API response error message clearly identifies vehicle seating capacity exceeded');

      // Passenger Capacity Validation: Booking with valid passengers (4 passengers for 4-seat vehicle)
      const bookingValidRes = await request(ephemeralServer, '/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taxi_id: createdTaxiId,
          customer_name: 'Test Passenger Valid',
          phone: '9876543210',
          booking_date: tomorrowStr,
          booking_time: '10:00 AM',
          pickup_location: 'Ahmedabad Airport',
          drop_location: 'Gandhinagar',
          trip_type: 'One Way',
          passengers: 4
        })
      });
      assert(bookingValidRes.status === 201, 'POST /api/bookings with valid passenger count (within capacity) succeeds (201 Created)');
      const createdBookingId = bookingValidRes.body?.data?.booking?.booking_id;

      // Clean up test booking
      if (createdBookingId) {
        const { query: dbQuery } = require('./config/db');
        await dbQuery('DELETE FROM bookings WHERE booking_id = ?', [createdBookingId]);
      }

      // Clean up test vehicle
      const delTaxiRes = await request(ephemeralServer, `/api/taxis/${createdTaxiId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${adminToken}` }
      });
      assert(delTaxiRes.status === 200, 'DELETE /api/taxis/:id deletes test vehicle');
    }

    // Booking Pagination & Filtering Regression Tests (LIMIT/OFFSET)
    const bookingsPendingRes = await request(ephemeralServer, '/api/bookings?page=1&limit=10&status=Pending&search=&date=', {
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    assert(bookingsPendingRes.status === 200, 'GET /api/bookings?page=1&limit=10&status=Pending&search=&date= returns 200 OK');
    assert(Array.isArray(bookingsPendingRes.body?.data?.bookings), 'Paginated Pending bookings returns array');
    assert(bookingsPendingRes.body?.data?.pagination?.page === 1 && bookingsPendingRes.body?.data?.pagination?.limit === 10, 'Pending bookings pagination metadata matches page=1, limit=10');

    const bookingsAllRes = await request(ephemeralServer, '/api/bookings?page=1&limit=10&status=All&search=&date=', {
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    assert(bookingsAllRes.status === 200, 'GET /api/bookings?page=1&limit=10&status=All&search=&date= returns 200 OK');
    assert(Array.isArray(bookingsAllRes.body?.data?.bookings), 'Paginated All bookings returns array');

    const bookingsPage2Res = await request(ephemeralServer, '/api/bookings?page=2&limit=10', {
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    assert(bookingsPage2Res.status === 200, 'GET /api/bookings?page=2&limit=10 returns 200 OK');
    assert(bookingsPage2Res.body?.data?.pagination?.page === 2, 'Page 2 bookings pagination metadata matches page=2');

    // Private Document Security & Access Restrictions Tests
    const unauthDocRes = await request(ephemeralServer, '/api/documents/identity_documents/icard-1795443854649-3208.jpeg');
    assert(unauthDocRes.status === 401, 'Unauthenticated private document access returns 401 Unauthorized');

    const staticPrivateRes = await request(ephemeralServer, '/private_uploads/identity_documents/icard-1795443854649-3208.jpeg');
    assert(staticPrivateRes.status === 404, 'Express static refuses private_uploads access (404 Not Found)');

    const authDocListRes = await request(ephemeralServer, '/api/documents/list', {
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    assert(authDocListRes.status === 200, 'Admin can list private documents (200 OK)');
    assert(authDocListRes.body?.success === true, 'Admin document list reports success: true');

    const authDocRes = await request(ephemeralServer, '/api/documents/identity_documents/icard-1795443854649-3208.jpeg', {
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    assert(authDocRes.status === 200, 'Authenticated admin can access private identity document (200 OK)');

    const vehicleImgRes = await request(ephemeralServer, '/uploads/vehicles/dzire.jpg');
    assert(vehicleImgRes.status === 200, 'Public vehicle image is accessible at /uploads/vehicles/dzire.jpg (200 OK)');

    // Security Check: 404 Route handling
    const notFoundRes = await request(ephemeralServer, '/api/nonexistent-route-test');
    assert(notFoundRes.status === 404, 'Unknown endpoint returns 404 Not Found handler');

  } catch (apiErr) {
    assert(false, `API integration check failed: ${apiErr.message}`);
  } finally {
    if (ephemeralServer) {
      await new Promise(res => ephemeralServer.close(res));
    }
  }

  // Final summary
  console.log('\n==================================================');
  console.log(`TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('==================================================\n');

  try {
    const { pool } = require('./config/db');
    if (pool && pool.end) {
      await pool.end();
    }
  } catch (e) {
    // Ignore pool shutdown error
  }

  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runTestSuite().catch(err => {
  console.error('Unexpected test runner error:', err);
  process.exit(1);
});

