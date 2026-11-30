const mysql = require('./node_modules/mysql2/promise');
const http = require('http');
const path = require('path');
const dotenv = require('./node_modules/dotenv');
const jwt = require('./node_modules/jsonwebtoken');

dotenv.config({ path: path.join(__dirname, '.env') });

const app = require('./app');
const { pool } = require('./config/db');
const { JWT_SECRET } = require('./middleware/authMiddleware');

async function runTests() {
  console.log('================================================================');
  console.log('JALARAM TRAVELERS - SIMPLIFIED CATEGORY & CAR FORM VERIFICATION');
  console.log('================================================================\n');

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  const adminToken = jwt.sign({ admin_id: 1, username: 'admin' }, JWT_SECRET, { expiresIn: '1h' });

  function apiFetch(urlPath, options = {}) {
    return new Promise((resolve, reject) => {
      const u = new URL(urlPath, baseUrl);
      const postData = options.body ? options.body : null;
      const headers = {
        'Authorization': `Bearer ${adminToken}`,
        ...(options.headers || {})
      };
      if (postData && !headers['Content-Type']) {
        headers['Content-Type'] = 'application/json';
      }

      const req = http.request(u, {
        method: options.method || 'GET',
        headers
      }, (res) => {
        let body = '';
        res.on('data', chunk => body += chunk);
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, data: JSON.parse(body) });
          } catch (e) {
            resolve({ status: res.statusCode, data: {} });
          }
        });
      });
      req.on('error', reject);
      if (postData) req.write(postData);
      req.end();
    });
  }

  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'jalaram_travelers',
    port: Number(process.env.DB_PORT) || 3306
  });

  let testCatId = null;
  let testCarId = null;

  try {
    // -------------------------------------------------------------------------
    // TEST 1: Create Category WITHOUT category_name (auto-generated from Brand + Model)
    // -------------------------------------------------------------------------
    console.log('--- TEST 1: Create Category without category_name (Auto-generated from Brand + Model) ---');
    const catPayload = {
      brand: 'Toyota',
      model: 'Innova Hycross',
      variant: 'ZX Hybrid',
      seats: 7,
      price_per_km: 22.50,
      description: 'Luxury multi-utility hybrid vehicle',
      status: 'Active'
    };

    const res1 = await apiFetch('/api/categories', {
      method: 'POST',
      body: JSON.stringify(catPayload)
    });

    console.log('  Create Response Status:', res1.status);
    console.log('  Created Category Name:', res1.data.data?.category?.category_name);

    if (res1.status === 201 && res1.data.data?.category?.category_name === 'Toyota Innova Hycross') {
      testCatId = res1.data.data.category.category_id;
      console.log(`  ✅ PASS: Category created with auto-generated name 'Toyota Innova Hycross' (ID: ${testCatId})`);
    } else {
      throw new Error(`TEST 1 Failed: ${JSON.stringify(res1.data)}`);
    }

    // -------------------------------------------------------------------------
    // TEST 2: Reject duplicate category for same Brand, Model and Variant combination
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 2: Duplicate Prevention for Brand + Model + Variant ---');
    const dupRes = await apiFetch('/api/categories', {
      method: 'POST',
      body: JSON.stringify(catPayload)
    });

    console.log('  Duplicate Attempt Status:', dupRes.status);
    console.log('  Duplicate Rejection Message:', dupRes.data.message);

    if (dupRes.status === 400 && dupRes.data.message.includes('already exists')) {
      console.log('  ✅ PASS: Duplicate category correctly rejected with 400 error.');
    } else {
      throw new Error(`TEST 2 Failed: Expected 400 rejection, got ${dupRes.status}`);
    }

    // -------------------------------------------------------------------------
    // TEST 3: Add Physical Car under Category (Inherits Brand, Model, Seats, Rate)
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 3: Add Physical Car under Category ---');
    const carPayload = {
      category_id: testCatId,
      vehicle_number: 'GJ 03 XY 7777',
      taxi_name: 'Innova Hycross Unit 1',
      availability: 'Available',
      status: 'Active'
    };

    const res3 = await apiFetch(`/api/categories/${testCatId}/cars`, {
      method: 'POST',
      body: JSON.stringify(carPayload)
    });

    console.log('  Add Car Status:', res3.status);
    const createdCar = res3.data.data?.car;
    console.log(`  Created Car: ID=${createdCar?.taxi_id}, Reg=${createdCar?.vehicle_number}, Brand=${createdCar?.brand}, Model=${createdCar?.model}, Seats=${createdCar?.seats}, Rate=₹${createdCar?.price_per_km}/km`);

    if (
      res3.status === 201 &&
      createdCar?.vehicle_number === 'GJ 03 XY 7777' &&
      createdCar?.brand === 'Toyota' &&
      createdCar?.model === 'Innova Hycross' &&
      Number(createdCar?.seats) === 7 &&
      Number(createdCar?.price_per_km) === 22.5
    ) {
      testCarId = createdCar.taxi_id;
      console.log('  ✅ PASS: Physical car successfully created and inherited all category attributes.');
    } else {
      throw new Error(`TEST 3 Failed: ${JSON.stringify(res3.data)}`);
    }

    // -------------------------------------------------------------------------
    // TEST 4: Customer View Shows 1 Category Card (No Registration Number)
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 4: Customer Endpoint Displays Category Card without Registration Numbers ---');
    const custRes = await apiFetch('/api/categories?available_only=true');
    const categories = custRes.data.data?.categories || [];
    const testCatCust = categories.find(c => c.category_id === testCatId);

    console.log(`  Found in customer categories: ${!!testCatCust}`);
    console.log(`  Category Name: ${testCatCust?.category_name}, Seats: ${testCatCust?.seats}, Price: ₹${testCatCust?.price_per_km}/km`);
    console.log(`  Public Registration Number Leaked? ${testCatCust?.vehicle_number ? 'YES' : 'NO'}`);

    if (testCatCust && !testCatCust.vehicle_number) {
      console.log('  ✅ PASS: Category card displayed cleanly without public registration number.');
    } else {
      throw new Error('TEST 4 Failed: Category card missing or registration number leaked.');
    }

    // -------------------------------------------------------------------------
    // TEST 5: Booking Workflow Assigns Physical Car to Booking
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 5: Booking Request for Category Assigns Physical Car ---');
    const bookingRes = await apiFetch('/api/bookings', {
      method: 'POST',
      body: JSON.stringify({
        category_id: testCatId,
        customer_name: 'Test Customer Hycross',
        phone: '9876543219',
        booking_date: '2026-12-28',
        booking_time: '08:00:00',
        pickup_location: 'Rajkot Airport',
        drop_location: 'Dwarka',
        trip_type: 'Round Trip',
        passengers: 5
      })
    });

    console.log('  Booking Response Status:', bookingRes.status);
    const bk = bookingRes.data.data?.booking;
    console.log(`  Assigned Taxi ID: ${bk?.taxi_id}, Reg: ${bk?.vehicle_number}, Rate Snapshot: ₹${bk?.rate_per_km}/km`);

    if (bookingRes.status === 201 && bk?.taxi_id === testCarId && bk?.vehicle_number === 'GJ 03 XY 7777') {
      console.log('  ✅ PASS: Booking correctly assigned the physical car and its registration number.');
      // Clean up booking
      await conn.query('DELETE FROM bookings WHERE booking_id = ?', [bk.booking_id]);
    } else {
      throw new Error(`TEST 5 Failed: ${JSON.stringify(bookingRes.data)}`);
    }

    console.log('\n================================================================');
    console.log('ALL VERIFICATION TESTS COMPLETED SUCCESSFULLY! ✅');
    console.log('================================================================\n');

    // Clean up temporary test assets
    if (testCarId) {
      await conn.query('DELETE FROM taxis WHERE taxi_id = ?', [testCarId]).catch(() => {});
    }
    if (testCatId) {
      await conn.query('DELETE FROM vehicle_categories WHERE category_id = ?', [testCatId]).catch(() => {});
    }

    await conn.end();
    if (pool) await pool.end();
    server.close(() => {
      process.exit(0);
    });
  } catch (err) {
    console.error('\n❌ TEST RUN FAILED:', err);
    if (testCarId) {
      await conn.query('DELETE FROM taxis WHERE taxi_id = ?', [testCarId]).catch(() => {});
    }
    if (testCatId) {
      await conn.query('DELETE FROM vehicle_categories WHERE category_id = ?', [testCatId]).catch(() => {});
    }
    await conn.end();
    if (pool) await pool.end();
    server.close(() => {
      process.exit(1);
    });
  }
}

runTests();
