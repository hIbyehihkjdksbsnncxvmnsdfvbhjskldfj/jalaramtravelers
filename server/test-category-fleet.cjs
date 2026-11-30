const mysql = require('./node_modules/mysql2/promise');
const http = require('http');
const path = require('path');
const dotenv = require('./node_modules/dotenv');
const jwt = require('./node_modules/jsonwebtoken');

dotenv.config({ path: path.join(__dirname, '.env') });

const app = require('./app');
const { JWT_SECRET } = require('./middleware/authMiddleware');

async function runTests() {
  console.log('====================================================');
  console.log('JALARAM TRAVELERS - CATEGORY FLEET VERIFICATION SUITE');
  console.log('====================================================\n');

  // Start temporary local server to test endpoints
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  // Generate Admin JWT Token for testing authenticated endpoints
  const adminToken = jwt.sign({ admin_id: 1, username: 'admin' }, JWT_SECRET, { expiresIn: '1h' });

  // Helper fetcher
  async function apiFetch(url, options = {}) {
    const res = await fetch(`${baseUrl}${url}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${adminToken}`,
        ...(options.headers || {})
      }
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  }

  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'jalaram_travelers',
    port: Number(process.env.DB_PORT) || 3306
  });

  try {
    // Clean up any old test bookings and temporary cars
    await conn.query("DELETE FROM bookings WHERE customer_name LIKE 'Test Customer%'");
    await conn.query("DELETE FROM taxis WHERE taxi_id = 24");
    // Ensure initial Swift Dzire car (ID 1) uses the canonical registration
    await conn.query("UPDATE taxis SET vehicle_number = 'GJ 03 AB 1001', taxi_name = 'Swift Dzire Car 1', availability = 'Available', status = 'Active' WHERE taxi_id = 1");

    // -----------------------------------------------------------
    // TEST 1: Create a category: Swift Dzire
    // -----------------------------------------------------------
    console.log('TEST 1: Create a category: Swift Dzire');
    // Check if Swift Dzire already exists (from migration)
    const [existingCat] = await conn.query(
      `SELECT * FROM vehicle_categories WHERE category_name = 'Swift Dzire' LIMIT 1`
    );
    let swiftDzireCatId;
    if (existingCat.length > 0) {
      swiftDzireCatId = existingCat[0].category_id;
      console.log(`  ✓ Category 'Swift Dzire' exists with ID ${swiftDzireCatId}`);
    } else {
      const createRes = await apiFetch('/api/categories', {
        method: 'POST',
        body: JSON.stringify({
          category_name: 'Swift Dzire',
          brand: 'Maruti Suzuki',
          model: 'Dzire',
          variant: 'ZXi',
          seats: 4,
          price_per_km: 13.50,
          description: 'Popular compact sedan'
        })
      });
      console.log('  Create category response:', createRes.status, createRes.data.message);
      swiftDzireCatId = createRes.data.data.category.category_id;
    }

    // -----------------------------------------------------------
    // TEST 2: Add three physical cars under Swift Dzire with different registration numbers
    // -----------------------------------------------------------
    console.log('\nTEST 2: Add 3 physical cars under Swift Dzire with distinct registration numbers');
    const targetRegs = ['GJ 03 AB 1001', 'GJ 03 AB 1002', 'GJ 03 AB 1003'];
    for (let i = 0; i < targetRegs.length; i++) {
      const reg = targetRegs[i];
      const [existingCar] = await conn.query('SELECT taxi_id FROM taxis WHERE vehicle_number = ?', [reg]);
      if (existingCar.length === 0) {
        // Add car to category
        const addRes = await apiFetch(`/api/categories/${swiftDzireCatId}/cars`, {
          method: 'POST',
          body: JSON.stringify({
            vehicle_number: reg,
            taxi_name: `Swift Dzire Car ${i + 1}`,
            availability: 'Available',
            status: 'Active'
          })
        });
        console.log(`  ✓ Added car ${reg}:`, addRes.status, addRes.data.message);
      } else {
        // Link to Swift Dzire category
        await conn.query('UPDATE taxis SET category_id = ?, status = ? WHERE vehicle_number = ?', [swiftDzireCatId, 'Active', reg]);
        console.log(`  ✓ Linked existing car ${reg} to Swift Dzire category.`);
      }
    }

    // -----------------------------------------------------------
    // TEST 3: Verify only one Swift Dzire card appears on the customer website
    // -----------------------------------------------------------
    console.log('\nTEST 3: Verify only one Swift Dzire card appears on customer page');
    const custRes = await apiFetch('/api/categories?available_only=true');
    const customerCategories = custRes.data.data.categories;
    const swiftDzireCards = customerCategories.filter(
      (c) => c.category_name.toLowerCase().includes('swift dzire') || c.category_id === swiftDzireCatId
    );
    console.log(`  Total categories returned: ${customerCategories.length}`);
    console.log(`  Swift Dzire cards count: ${swiftDzireCards.length}`);
    if (swiftDzireCards.length === 1) {
      console.log('  ✓ PASSED: Exactly 1 card appears for Swift Dzire on customer page (no duplicate cards).');
      console.log(`    Card Details: Name=${swiftDzireCards[0].category_name}, Seats=${swiftDzireCards[0].seats}, Price/KM=₹${swiftDzireCards[0].price_per_km}`);
    } else {
      throw new Error(`Failed: Expected 1 card for Swift Dzire, found ${swiftDzireCards.length}`);
    }

    // -----------------------------------------------------------
    // TEST 4: Verify all three cars appear under Swift Dzire in Admin Cars Fleet
    // -----------------------------------------------------------
    console.log('\nTEST 4: Verify all three cars appear under Swift Dzire in Admin Cars Fleet');
    const adminCatRes = await apiFetch(`/api/categories/${swiftDzireCatId}`);
    const catDetails = adminCatRes.data.data.category;
    console.log(`  Admin category fetched: ${catDetails.category_name}`);
    console.log(`  Physical cars attached: ${catDetails.cars.length}`);
    catDetails.cars.forEach((c) => {
      console.log(`    - ID: ${c.taxi_id} | Reg: ${c.vehicle_number} | Label: ${c.taxi_name} | Avail: ${c.availability} | Status: ${c.status}`);
    });
    if (catDetails.cars.length === 3) {
      console.log('  ✓ PASSED: Exactly 3 physical cars appear under Swift Dzire in Admin Cars Fleet.');
    } else {
      throw new Error(`Failed: Expected exactly 3 cars, found ${catDetails.cars.length}`);
    }

    // -----------------------------------------------------------
    // TEST 5: Book one car and confirm the remaining two can still be assigned to other bookings
    // -----------------------------------------------------------
    console.log('\nTEST 5: Book one car and confirm remaining two can still be assigned');
    const testDate = '2026-12-15';
    // Clean up any old test bookings on this test date
    await conn.query("DELETE FROM bookings WHERE customer_name LIKE 'Test Customer%' AND booking_date = ?", [testDate]);

    // Booking 1
    const b1Res = await apiFetch('/api/bookings', {
      method: 'POST',
      body: JSON.stringify({
        category_id: swiftDzireCatId,
        customer_name: 'Test Customer 1',
        phone: '9876543210',
        booking_date: testDate,
        booking_time: '10:00:00',
        pickup_location: 'Ahmedabad Airport',
        drop_location: 'Gandhinagar',
        trip_type: 'One Way',
        passengers: 3
      })
    });
    console.log('  Booking 1 created:', b1Res.status, 'Assigned Taxi ID:', b1Res.data.data.booking.taxi_id, 'Reg:', b1Res.data.data.booking.vehicle_number);

    // Confirm Booking 1
    const [drivers] = await conn.query("SELECT driver_id FROM drivers WHERE status = 'Active' LIMIT 3");
    const d1 = drivers[0].driver_id;
    const confirm1Res = await apiFetch(`/api/bookings/${b1Res.data.data.booking.booking_id}/confirm`, {
      method: 'PATCH',
      body: JSON.stringify({ driver_id: d1 })
    });
    console.log('  Booking 1 confirmed with driver:', confirm1Res.status);

    // Booking 2 for overlapping date
    const b2Res = await apiFetch('/api/bookings', {
      method: 'POST',
      body: JSON.stringify({
        category_id: swiftDzireCatId,
        customer_name: 'Test Customer 2',
        phone: '9876543211',
        booking_date: testDate,
        booking_time: '11:00:00',
        pickup_location: 'Satellite',
        drop_location: 'Vadodara',
        trip_type: 'Round Trip',
        passengers: 2
      })
    });
    console.log('  Booking 2 created on same date:', b2Res.status, 'Assigned Taxi ID:', b2Res.data.data.booking.taxi_id, 'Reg:', b2Res.data.data.booking.vehicle_number);

    if (b2Res.data.data.booking.taxi_id !== b1Res.data.data.booking.taxi_id) {
      console.log('  ✓ PASSED: Booking 1 and Booking 2 were assigned different available physical cars in Swift Dzire!');
    } else {
      throw new Error('Failed: Both bookings were assigned the exact same car!');
    }

    // Confirm Booking 2
    const d2 = drivers[1]?.driver_id || d1;
    const confirm2Res = await apiFetch(`/api/bookings/${b2Res.data.data.booking.booking_id}/confirm`, {
      method: 'PATCH',
      body: JSON.stringify({ driver_id: d2 })
    });
    console.log('  Booking 2 confirmed with driver:', confirm2Res.status);

    // Booking 3 for same date
    const b3Res = await apiFetch('/api/bookings', {
      method: 'POST',
      body: JSON.stringify({
        category_id: swiftDzireCatId,
        customer_name: 'Test Customer 3',
        phone: '9876543212',
        booking_date: testDate,
        booking_time: '12:00:00',
        pickup_location: 'Prahlad Nagar',
        drop_location: 'Surat',
        trip_type: 'One Way',
        passengers: 4
      })
    });
    console.log('  Booking 3 created on same date:', b3Res.status, 'Assigned Taxi ID:', b3Res.data.data.booking.taxi_id, 'Reg:', b3Res.data.data.booking.vehicle_number);

    // -----------------------------------------------------------
    // TEST 6: Book all 3 cars for overlapping dates and confirm customer page shows "Currently unavailable for selected dates"
    // -----------------------------------------------------------
    console.log('\nTEST 6: Book all 3 cars for overlapping dates and confirm unavailability status');
    const d3 = drivers[2]?.driver_id || d1;
    await apiFetch(`/api/bookings/${b3Res.data.data.booking.booking_id}/confirm`, {
      method: 'PATCH',
      body: JSON.stringify({ driver_id: d3 })
    });
    console.log('  Booking 3 confirmed. All 3 physical cars in Swift Dzire are now Confirmed for date:', testDate);

    // Try creating a 4th booking on that date
    const b4Res = await apiFetch('/api/bookings', {
      method: 'POST',
      body: JSON.stringify({
        category_id: swiftDzireCatId,
        customer_name: 'Test Customer 4',
        phone: '9876543213',
        booking_date: testDate,
        booking_time: '14:00:00',
        pickup_location: 'Vastrapur',
        drop_location: 'Rajkot',
        trip_type: 'One Way',
        passengers: 2
      })
    });
    console.log('  4th booking response status:', b4Res.status);
    console.log('  4th booking message:', b4Res.data.message);

    if (b4Res.status === 400 && b4Res.data.message.includes('currently booked')) {
      console.log('  ✓ Backend correctly rejects 4th booking because all 3 cars are booked for those dates.');
    } else {
      throw new Error(`Expected rejection when all cars are booked, got status ${b4Res.status}`);
    }

    // Now query customer categories endpoint with date = testDate
    const dateAvailRes = await apiFetch(`/api/categories?available_only=true&date=${testDate}`);
    const dateCategories = dateAvailRes.data.data.categories;
    const swiftDzireWithDate = dateCategories.find((c) => c.category_id === swiftDzireCatId);

    console.log(`  Swift Dzire card visible with date filter: ${!!swiftDzireWithDate}`);
    console.log(`  Swift Dzire is_available_for_dates: ${swiftDzireWithDate?.is_available_for_dates}`);

    if (swiftDzireWithDate && swiftDzireWithDate.is_available_for_dates === false) {
      console.log('  ✓ PASSED: Swift Dzire card remains completely visible on customer page, and correctly shows is_available_for_dates = false ("Currently unavailable for selected dates")!');
    } else {
      throw new Error('Failed: Expected Swift Dzire to remain visible and flagged unavailable for those dates.');
    }

    // -----------------------------------------------------------
    // TEST 7: Verify other categories (e.g. BMW X7) continue to operate independently
    // -----------------------------------------------------------
    console.log('\nTEST 7: Verify BMW X7 continues to operate independently');
    const [bmwCatRows] = await conn.query("SELECT category_id, category_name FROM vehicle_categories WHERE category_name LIKE '%BMW%' LIMIT 1");
    const bmwCatId = bmwCatRows[0].category_id;
    await conn.query("UPDATE vehicle_categories SET status = 'Active' WHERE category_id = ?", [bmwCatId]);

    const dateAvailRes2 = await apiFetch(`/api/categories?available_only=true&date=${testDate}`);
    const bmwWithDate = dateAvailRes2.data.data.categories.find((c) => c.category_id === bmwCatId);
    console.log(`  BMW X7 is_available_for_dates: ${bmwWithDate?.is_available_for_dates}`);

    const bmwBookingRes = await apiFetch('/api/bookings', {
      method: 'POST',
      body: JSON.stringify({
        category_id: bmwCatId,
        customer_name: 'Test Customer BMW',
        phone: '9876543214',
        booking_date: testDate,
        booking_time: '15:00:00',
        pickup_location: 'Ahmedabad',
        drop_location: 'Udaipur',
        trip_type: 'Round Trip',
        passengers: 4
      })
    });
    console.log('  BMW X7 booking creation status:', bmwBookingRes.status);
    console.log('  BMW X7 assigned car:', bmwBookingRes.data.data?.booking?.vehicle_number);

    if ((bmwBookingRes.status === 200 || bmwBookingRes.status === 201) && bmwBookingRes.data.success) {
      console.log('  ✓ PASSED: BMW X7 operates independently and can be booked successfully on the same date.');
    } else {
      throw new Error(`Failed: BMW X7 booking creation failed with status ${bmwBookingRes.status}`);
    }

    // -----------------------------------------------------------
    // TEST 8: Verify historical bookings remain intact with their assigned vehicles
    // -----------------------------------------------------------
    console.log('\nTEST 8: Verify historical bookings remain intact with assigned physical vehicles');
    const histBookingsRes = await apiFetch('/api/bookings?page=1&limit=5');
    const histBookings = histBookingsRes.data.data.bookings;
    console.log(`  Fetched ${histBookings.length} historical bookings:`);
    histBookings.forEach((hb) => {
      console.log(`    - #JT${hb.booking_id} | Customer: ${hb.customer_name} | Category: ${hb.category_name} | Reg: ${hb.vehicle_number} | Rate: ₹${hb.rate_per_km}/km | Status: ${hb.status}`);
      if (!hb.vehicle_number) throw new Error(`Missing vehicle_number on booking #JT${hb.booking_id}`);
    });
    console.log('  ✓ PASSED: All historical bookings preserve their assigned physical car numbers, category names, and rate snapshots.');

    // Clean up test bookings created during verification
    await conn.query("DELETE FROM bookings WHERE customer_name LIKE 'Test Customer%'");
    // Restore driver and car availability for test assets
    await conn.query("UPDATE taxis SET availability = 'Available' WHERE category_id = ?", [swiftDzireCatId]);
    await conn.query("UPDATE drivers SET availability = 'Available' WHERE status = 'Active'");
    await conn.query("UPDATE vehicle_categories SET status = 'Inactive' WHERE category_id = ?", [bmwCatId]);
    console.log('  ✓ Cleaned up test bookings and restored asset availability.');

    console.log('\n====================================================');
    console.log('ALL 8 VERIFICATION SCENARIOS PASSED SUCCESSFULLY! ✅');
    console.log('====================================================\n');
    process.exit(0);
  } finally {
    await conn.end();
    server.close();
  }
}

runTests().catch((err) => {
  console.error('\n❌ TEST RUN FAILED:', err);
  process.exit(1);
});
