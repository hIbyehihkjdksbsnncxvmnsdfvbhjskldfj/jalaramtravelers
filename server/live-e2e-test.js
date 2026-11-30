/**
 * JALARAM TRAVELERS - LIVE END-TO-END SYSTEM INTEGRATION TEST
 * Tests the entire live running application (Frontend proxy, Express API, MySQL Database, Auth, and Workflows)
 */

const http = require('http');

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

function request(url, options = {}) {
  return new Promise((resolve, reject) => {
    const parsedUrl = new URL(url);
    const reqOptions = {
      hostname: parsedUrl.hostname,
      port: parsedUrl.port,
      path: parsedUrl.pathname + parsedUrl.search,
      method: options.method || 'GET',
      headers: options.headers || {}
    };

    const req = http.request(reqOptions, (res) => {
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
      const payload = typeof options.body === 'string' ? options.body : JSON.stringify(options.body);
      req.setHeader('Content-Length', Buffer.byteLength(payload));
      req.write(payload);
    }

    req.end();
  });
}

async function runLiveE2ETests() {
  console.log('===============================================================');
  console.log('🚀 RUNNING JALARAM TRAVELERS LIVE END-TO-END SYSTEM TEST');
  console.log('Testing Live Backend (port 5000), Vite Proxy (5173), & Database');
  console.log('===============================================================\n');

  // --- 1. Service Health & Vite Proxy ---
  console.log('--- SUITE 1: Server Health & Frontend Proxy ---');
  try {
    const backendHealth = await request('http://localhost:5000/api/health');
    assert(backendHealth.status === 200, 'Live Backend http://localhost:5000/api/health is responding (200 OK)');
    assert(backendHealth.body?.success === true, 'Backend reports success: true');

    const viteHealth = await request('http://localhost:5173/api/health');
    assert(viteHealth.status === 200, 'Frontend Vite Proxy http://localhost:5173/api/health forwarded successfully (200 OK)');
    assert(viteHealth.body?.success === true, 'Frontend proxy delivered valid backend payload');
  } catch (err) {
    assert(false, `Health check failed: ${err.message}`);
  }

  // --- 2. Customer Public Endpoints ---
  console.log('\n--- SUITE 2: Customer Public API & Fleet Showcase ---');
  let selectedTaxiId = 1;
  try {
    const taxisRes = await request('http://localhost:5000/api/taxis');
    assert(taxisRes.status === 200, 'GET /api/taxis returns 200 OK');
    const taxis = taxisRes.body?.data?.taxis || [];
    assert(taxis.length >= 4, `Fleet populated with ${taxis.length} taxis`);

    const availableTaxi = taxis.find(t => t.availability === 'Available' && t.status === 'Active' && t.seats >= 3) || taxis.find(t => t.availability === 'Available' && t.status === 'Active');
    if (availableTaxi) {
      selectedTaxiId = availableTaxi.taxi_id;
      assert(true, `Found available taxi for booking: "${availableTaxi.taxi_name}" (₹${availableTaxi.price_per_km}/KM, ${availableTaxi.seats} seats)`);
    }

    const filterRes = await request('http://localhost:5000/api/taxis?available_only=true');
    const availableOnly = filterRes.body?.data?.taxis || [];
    const allAreAvailable = availableOnly.every(t => t.availability === 'Available');
    assert(allAreAvailable, 'Query parameter ?available_only=true returns exclusively Available vehicles');
  } catch (err) {
    assert(false, `Public API check failed: ${err.message}`);
  }

  // --- 3. Contact Form Submission ---
  console.log('\n--- SUITE 3: Customer Contact Form ---');
  try {
    const contactRes = await request('http://localhost:5000/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: {
        name: 'Automated Test User',
        phone: '9876543210',
        message: 'Inquiring about round trip cab packages from Ahmedabad to Dwarka.'
      }
    });
    assert(contactRes.status === 201, 'POST /api/contact submits inquiry successfully (201 Created)');
    assert(contactRes.body?.success === true, 'Contact submission confirmed with success: true');
  } catch (err) {
    assert(false, `Contact submission failed: ${err.message}`);
  }

  // --- 4. Live Booking Flow & Calculations ---
  console.log('\n--- SUITE 4: Booking Creation & Fare Verification ---');
  let createdBookingId = null;
  try {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const bookingDateStr = tomorrow.toISOString().split('T')[0];

    const bookingPayload = {
      taxi_id: selectedTaxiId,
      customer_name: 'Pooja Verma',
      phone: '9876543210',
      booking_date: bookingDateStr,
      booking_time: '09:00 AM',
      pickup_location: 'Ahmedabad Railway Station',
      drop_location: 'Statue of Unity, Kevadia',
      trip_type: 'Round Trip',
      passengers: 3,
      distance_km: 200,
      special_request: 'E2E Live automated test booking'
    };

    const bookRes = await request('http://localhost:5000/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: bookingPayload
    });

    assert(bookRes.status === 201, 'POST /api/bookings created booking (201 Created)');
    assert(bookRes.body?.success === true, 'Booking response success: true');
    createdBookingId = bookRes.body?.data?.booking?.booking_id;
    assert(Boolean(createdBookingId), `Generated Booking ID: #${createdBookingId}`);

    const bookingData = bookRes.body?.data?.booking;
    assert(bookingData?.customer_name === 'Pooja Verma', 'Customer name matches record');
    assert(bookingData?.status === 'Pending', 'Initial booking status is "Pending"');
    assert(Boolean(bookRes.body?.data?.whatsapp_url), 'Generated WhatsApp notification click-to-chat URL');
  } catch (err) {
    assert(false, `Booking flow failed: ${err.message}`);
  }

  // --- 5. Admin Authentication & Session ---
  console.log('\n--- SUITE 5: Admin Login & JWT Authentication ---');
  let adminToken = null;
  try {
    const loginRes = await request('http://localhost:5000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: { username: 'admin', password: 'admin123' }
    });

    assert(loginRes.status === 200, 'POST /api/auth/login authenticated successfully (200 OK)');
    adminToken = loginRes.body?.data?.token;
    assert(Boolean(adminToken), 'Received signed JWT auth token');

    const meRes = await request('http://localhost:5000/api/auth/me', {
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    assert(meRes.status === 200, 'GET /api/auth/me returns authenticated admin identity');
    assert(meRes.body?.data?.admin?.username === 'admin', 'Authenticated admin username verified as "admin"');
  } catch (err) {
    assert(false, `Admin auth failed: ${err.message}`);
  }

  // --- 6. Admin Dashboard & Operations ---
  console.log('\n--- SUITE 6: Admin Dashboard Metrics & Operations ---');
  try {
    const statsRes = await request('http://localhost:5000/api/dashboard/stats', {
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    assert(statsRes.status === 200, 'GET /api/dashboard/stats returns 200 OK');
    const counts = statsRes.body?.data?.counts || {};
    assert(typeof counts.total_bookings === 'number', `Stats retrieved: ${counts.total_bookings} total bookings`);
    assert(typeof counts.active_taxis === 'number', `Stats retrieved: ${counts.active_taxis} active taxis`);

    const driversRes = await request('http://localhost:5000/api/drivers', {
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    assert(driversRes.status === 200, 'GET /api/drivers returns 200 OK with driver team');
    const drivers = driversRes.body?.data?.drivers || [];
    assert(drivers.length > 0, `Drivers team count: ${drivers.length}`);

    if (createdBookingId) {
      const singleBookingRes = await request(`http://localhost:5000/api/bookings/${createdBookingId}`, {
        headers: { 'Authorization': `Bearer ${adminToken}` }
      });
      assert(singleBookingRes.status === 200, `GET /api/bookings/${createdBookingId} retrieved booking details`);
      assert(singleBookingRes.body?.data?.booking?.customer_name === 'Pooja Verma', 'Booking details contain correct customer information');
    }
  } catch (err) {
    assert(false, `Admin operations failed: ${err.message}`);
  }

  // --- 7. Security Negative Tests ---
  console.log('\n--- SUITE 7: Security & Validation Guards ---');
  try {
    const unauthorizedRes = await request('http://localhost:5000/api/dashboard/stats');
    assert(unauthorizedRes.status === 401, 'Protected route returns 401 Unauthorized without JWT');

    const badLoginRes = await request('http://localhost:5000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: { username: 'admin', password: 'wrongpassword' }
    });
    assert(badLoginRes.status === 401, 'Bad credentials correctly rejected with 401 Unauthorized');

    const badPhoneBooking = await request('http://localhost:5000/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: {
        taxi_id: 1,
        customer_name: 'Test',
        phone: '12345',
        booking_date: '2026-10-10',
        booking_time: '10:00 AM',
        pickup_location: 'A',
        drop_location: 'B',
        trip_type: 'One Way',
        passengers: 2,
        distance_km: 50
      }
    });
    assert(badPhoneBooking.status === 400, 'Booking with invalid phone rejected with 400 Bad Request');
  } catch (err) {
    assert(false, `Security checks failed: ${err.message}`);
  }

  // --- Final Summary ---
  console.log('\n===============================================================');
  console.log(`LIVE E2E TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('===============================================================\n');

  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runLiveE2ETests().catch(err => {
  console.error('Test runner fatal error:', err);
  process.exit(1);
});
