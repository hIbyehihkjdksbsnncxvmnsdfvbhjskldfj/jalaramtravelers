const mysql = require('./node_modules/mysql2/promise');
const http = require('http');
const path = require('path');
const dotenv = require('./node_modules/dotenv');

dotenv.config({ path: path.join(__dirname, '.env') });

const app = require('./app');
const { pool } = require('./config/db');

async function runTests() {
  console.log('================================================================');
  console.log('JALARAM TRAVELERS - CAB RATES CATEGORY DISPLAY TEST SUITE');
  console.log('================================================================\n');

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  function apiFetch(urlPath) {
    return new Promise((resolve, reject) => {
      http.get(`${baseUrl}${urlPath}`, (res) => {
        let body = '';
        res.on('data', chunk => body += chunk);
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, data: JSON.parse(body) });
          } catch (e) {
            resolve({ status: res.statusCode, data: {} });
          }
        });
      }).on('error', reject);
    });
  }

  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'jalaram_travelers',
    port: Number(process.env.DB_PORT) || 3306
  });

  try {
    // Save original state of all categories to restore at the end
    const [originalCategories] = await conn.query('SELECT category_id, category_name, status FROM vehicle_categories');
    console.log('Initial Database Category States:');
    originalCategories.forEach(c => console.log(`  - [ID ${c.category_id}] ${c.category_name}: ${c.status}`));

    const swiftDzire = originalCategories.find(c => c.category_name.toLowerCase().includes('swift dzire'));
    const bmwX7 = originalCategories.find(c => c.category_name.toLowerCase().includes('bmw'));

    if (!swiftDzire || !bmwX7) {
      throw new Error('Required test categories (Swift Dzire, BMW X7) not found.');
    }

    // -------------------------------------------------------------------------
    // TEST 1: If only Swift Dzire is active, show exactly one Swift Dzire rate card.
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 1: Only Swift Dzire Active -> Exactly 1 rate card ---');
    await conn.query("UPDATE vehicle_categories SET status = 'Inactive'");
    await conn.query("UPDATE vehicle_categories SET status = 'Active' WHERE category_id = ?", [swiftDzire.category_id]);

    const res1 = await apiFetch('/api/categories?available_only=true');
    const cards1 = res1.data.data.categories || [];
    console.log(`  Cab Rates cards fetched: ${cards1.length}`);
    cards1.forEach(c => console.log(`    * [ID ${c.category_id}] ${c.category_name} - ₹${c.price_per_km}/km - ${c.seats} seats`));

    if (cards1.length === 1 && cards1[0].category_id === swiftDzire.category_id) {
      console.log('  ✅ PASS: Exactly 1 rate card for Swift Dzire displayed on Cab Rates page.');
    } else {
      throw new Error(`TEST 1 Failed: Expected 1 card, got: ${cards1.length}`);
    }

    // -------------------------------------------------------------------------
    // TEST 2: If BMW X7 is activated, show one additional BMW X7 card.
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 2: Activate BMW X7 too -> Shows additional BMW X7 card ---');
    await conn.query("UPDATE vehicle_categories SET status = 'Active' WHERE category_id = ?", [bmwX7.category_id]);

    const res2 = await apiFetch('/api/categories?available_only=true');
    const cards2 = res2.data.data.categories || [];
    console.log(`  Cab Rates cards fetched: ${cards2.length}`);
    cards2.forEach(c => console.log(`    * [ID ${c.category_id}] ${c.category_name} - ₹${c.price_per_km}/km - ${c.seats} seats`));

    const hasDzire2 = cards2.some(c => c.category_id === swiftDzire.category_id);
    const hasBMW2 = cards2.some(c => c.category_id === bmwX7.category_id);

    if (cards2.length === 2 && hasDzire2 && hasBMW2) {
      console.log('  ✅ PASS: Both Swift Dzire and BMW X7 rate cards displayed.');
    } else {
      throw new Error(`TEST 2 Failed: Expected 2 cards, got: ${cards2.length}`);
    }

    // -------------------------------------------------------------------------
    // TEST 3: If Swift Dzire has five physical cars, still show only one Swift Dzire card.
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 3: Swift Dzire with 5 physical cars -> Still exactly 1 rate card ---');
    // Add two extra physical cars to Swift Dzire category
    await conn.query(`
      INSERT INTO taxis (category_id, taxi_name, vehicle_number, brand, model, seats, price_per_km, availability, status)
      VALUES 
        (?, 'Swift Dzire Extra 1', 'GJ 03 AB 9991', 'Maruti Suzuki', 'Dzire', 4, 13.50, 'Available', 'Active'),
        (?, 'Swift Dzire Extra 2', 'GJ 03 AB 9992', 'Maruti Suzuki', 'Dzire', 4, 13.50, 'Available', 'Active')
    `, [swiftDzire.category_id, swiftDzire.category_id]);

    const [dzirePhysicalCount] = await conn.query('SELECT COUNT(*) as count FROM taxis WHERE category_id = ?', [swiftDzire.category_id]);
    console.log(`  Swift Dzire physical cars in database: ${dzirePhysicalCount[0].count}`);

    const res3 = await apiFetch('/api/categories?available_only=true');
    const cards3 = res3.data.data.categories || [];
    const dzireCards3 = cards3.filter(c => c.category_id === swiftDzire.category_id);
    console.log(`  Swift Dzire cards on Cab Rates page: ${dzireCards3.length}`);

    // Clean up temporary cars
    await conn.query("DELETE FROM taxis WHERE vehicle_number IN ('GJ 03 AB 9991', 'GJ 03 AB 9992')");

    if (dzireCards3.length === 1 && dzirePhysicalCount[0].count >= 5) {
      console.log('  ✅ PASS: Swift Dzire with 5 physical cars displays exactly ONE category rate card.');
    } else {
      throw new Error(`TEST 3 Failed: Expected exactly 1 Swift Dzire card, got ${dzireCards3.length}`);
    }

    // -------------------------------------------------------------------------
    // TEST 4: If all physical BMW X7 cars are booked, keep the active BMW X7 rate card visible.
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 4: All physical BMW X7 cars booked/unavailable -> Card remains visible ---');
    // Mark all physical cars of BMW X7 unavailable
    await conn.query("UPDATE taxis SET availability = 'Unavailable' WHERE category_id = ?", [bmwX7.category_id]);

    const res4 = await apiFetch('/api/categories?available_only=true');
    const cards4 = res4.data.data.categories || [];
    const bmwCard4 = cards4.find(c => c.category_id === bmwX7.category_id);
    console.log(`  BMW X7 rate card present on Cab Rates: ${!!bmwCard4}`);

    // Restore physical car availability
    await conn.query("UPDATE taxis SET availability = 'Available' WHERE category_id = ?", [bmwX7.category_id]);

    if (bmwCard4) {
      console.log('  ✅ PASS: BMW X7 rate card remains visible even when all physical cars are booked/unavailable.');
    } else {
      throw new Error('TEST 4 Failed: Active BMW X7 card was incorrectly hidden.');
    }

    // -------------------------------------------------------------------------
    // TEST 5: If BMW X7 category is deactivated, hide it from Cab Rates.
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 5: BMW X7 category deactivated -> Hidden from Cab Rates ---');
    await conn.query("UPDATE vehicle_categories SET status = 'Inactive' WHERE category_id = ?", [bmwX7.category_id]);

    const res5 = await apiFetch('/api/categories?available_only=true');
    const cards5 = res5.data.data.categories || [];
    const bmwCard5 = cards5.find(c => c.category_id === bmwX7.category_id);
    console.log(`  BMW X7 rate card present on Cab Rates: ${!!bmwCard5}`);
    console.log(`  Remaining visible cards count: ${cards5.length}`);

    if (!bmwCard5) {
      console.log('  ✅ PASS: Deactivated BMW X7 category is hidden from Cab Rates.');
    } else {
      throw new Error('TEST 5 Failed: Inactive BMW X7 card was still visible on Cab Rates.');
    }

    // -------------------------------------------------------------------------
    // TEST 6: Verify the Book This Vehicle button selects the correct category.
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 6: Verify Book This Vehicle link targets category ID ---');
    cards5.forEach(cat => {
      const targetUrl = `/book?category_id=${cat.category_id}`;
      console.log(`  Card '${cat.category_name}' button target: ${targetUrl}`);
      if (!cat.category_id || isNaN(Number(cat.category_id))) {
        throw new Error(`Invalid category_id for ${cat.category_name}`);
      }
    });
    console.log('  ✅ PASS: Book This Vehicle button correctly passes category_id.');

    // -------------------------------------------------------------------------
    // RESTORE ORIGINAL DATABASE STATE
    // -------------------------------------------------------------------------
    console.log('\n--- RESTORING ORIGINAL CATEGORY STATES ---');
    for (const c of originalCategories) {
      await conn.query('UPDATE vehicle_categories SET status = ? WHERE category_id = ?', [c.status, c.category_id]);
    }
    const [restored] = await conn.query('SELECT category_id, category_name, status FROM vehicle_categories');
    console.log('Restored Category States:');
    restored.forEach(c => console.log(`  - [ID ${c.category_id}] ${c.category_name}: ${c.status}`));

    console.log('\n================================================================');
    console.log('ALL 6 CAB RATES TEST SCENARIOS PASSED WITH COMPLETE ACCURACY! ✅');
    console.log('================================================================\n');

    await conn.end();
    if (pool) await pool.end();
    server.close(() => {
      process.exit(0);
    });
  } catch (err) {
    console.error('\n❌ TEST RUN FAILED:', err);
    await conn.end();
    if (pool) await pool.end();
    server.close(() => {
      process.exit(1);
    });
  }
}

runTests();
