const mysql = require('./node_modules/mysql2/promise');
const http = require('http');
const path = require('path');
const dotenv = require('./node_modules/dotenv');

dotenv.config({ path: path.join(__dirname, '.env') });

const app = require('./app');
const { pool } = require('./config/db');

async function runTests() {
  console.log('================================================================');
  console.log('JALARAM TRAVELERS - HOME PAGE ACTIVE CATEGORY FILTERING TEST SUITE');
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
            resolve({ status: res.status, data: JSON.parse(body) });
          } catch (e) {
            resolve({ status: res.status, data: {} });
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
    // Record original status of all categories to restore at the end
    const [originalCategories] = await conn.query('SELECT category_id, category_name, status FROM vehicle_categories');
    console.log('Original Category States:');
    originalCategories.forEach(c => console.log(`  - [ID ${c.category_id}] ${c.category_name}: ${c.status}`));

    const swiftDzire = originalCategories.find(c => c.category_name.toLowerCase().includes('swift dzire'));
    const bmwX7 = originalCategories.find(c => c.category_name.toLowerCase().includes('bmw'));

    if (!swiftDzire || !bmwX7) {
      throw new Error('Required test categories (Swift Dzire, BMW X7) not found in database.');
    }

    // -------------------------------------------------------------------------
    // TEST 1: Activate only Swift Dzire.
    // Home page and Our Cars page should both display only Swift Dzire.
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 1: Activate ONLY Swift Dzire ---');
    await conn.query("UPDATE vehicle_categories SET status = 'Inactive'");
    await conn.query("UPDATE vehicle_categories SET status = 'Active' WHERE category_id = ?", [swiftDzire.category_id]);

    const res1 = await apiFetch('/api/categories?available_only=true');
    const cats1 = res1.data.data.categories || [];
    console.log(`  Fetched active categories: ${cats1.length}`);
    cats1.forEach(c => console.log(`    * [ID ${c.category_id}] ${c.category_name} (${c.status})`));

    if (cats1.length === 1 && cats1[0].category_id === swiftDzire.category_id) {
      console.log('  ✅ PASS: Both Home page and Our Cars page fetch exactly 1 active category: Swift Dzire.');
    } else {
      throw new Error(`TEST 1 Failed: Expected only Swift Dzire, got: ${JSON.stringify(cats1)}`);
    }

    // -------------------------------------------------------------------------
    // TEST 2: Activate BMW X7 too.
    // Both pages should display Swift Dzire and BMW X7.
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 2: Activate BMW X7 too (Swift Dzire + BMW X7) ---');
    await conn.query("UPDATE vehicle_categories SET status = 'Active' WHERE category_id = ?", [bmwX7.category_id]);

    const res2 = await apiFetch('/api/categories?available_only=true');
    const cats2 = res2.data.data.categories || [];
    console.log(`  Fetched active categories: ${cats2.length}`);
    cats2.forEach(c => console.log(`    * [ID ${c.category_id}] ${c.category_name} (${c.status})`));

    const hasDzire2 = cats2.some(c => c.category_id === swiftDzire.category_id);
    const hasBMW2 = cats2.some(c => c.category_id === bmwX7.category_id);

    if (cats2.length === 2 && hasDzire2 && hasBMW2) {
      console.log('  ✅ PASS: Both pages display both Swift Dzire and BMW X7.');
    } else {
      throw new Error(`TEST 2 Failed: Expected Swift Dzire and BMW X7, got: ${JSON.stringify(cats2)}`);
    }

    // -------------------------------------------------------------------------
    // TEST 3: Deactivate Swift Dzire.
    // Both pages should display only BMW X7.
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 3: Deactivate Swift Dzire (Only BMW X7 active) ---');
    await conn.query("UPDATE vehicle_categories SET status = 'Inactive' WHERE category_id = ?", [swiftDzire.category_id]);

    const res3 = await apiFetch('/api/categories?available_only=true');
    const cats3 = res3.data.data.categories || [];
    console.log(`  Fetched active categories: ${cats3.length}`);
    cats3.forEach(c => console.log(`    * [ID ${c.category_id}] ${c.category_name} (${c.status})`));

    if (cats3.length === 1 && cats3[0].category_id === bmwX7.category_id) {
      console.log('  ✅ PASS: Both pages display ONLY BMW X7. Swift Dzire was automatically removed.');
    } else {
      throw new Error(`TEST 3 Failed: Expected only BMW X7, got: ${JSON.stringify(cats3)}`);
    }

    // -------------------------------------------------------------------------
    // TEST 4: Deactivate all categories.
    // Neither page should display inactive vehicles.
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 4: Deactivate ALL categories ---');
    await conn.query("UPDATE vehicle_categories SET status = 'Inactive'");

    const res4 = await apiFetch('/api/categories?available_only=true');
    const cats4 = res4.data.data.categories || [];
    console.log(`  Fetched active categories: ${cats4.length}`);

    if (cats4.length === 0) {
      console.log('  ✅ PASS: 0 categories returned. Neither page displays inactive vehicles; Home page renders empty state.');
    } else {
      throw new Error(`TEST 4 Failed: Expected 0 categories, got: ${JSON.stringify(cats4)}`);
    }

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
    console.log('ALL 4 TEST SCENARIOS PASSED WITH COMPLETE ACCURACY! ✅');
    console.log('================================================================\n');

    await conn.end();
    if (pool) await pool.end();
    server.close(() => {
      process.exit(0);
    });
  } catch (err) {
    console.error('\n❌ TEST RUN FAILED:', err);
    await conn.end();
    server.close(() => {
      process.exit(1);
    });
  }
}

runTests();
