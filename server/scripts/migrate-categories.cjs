const mysql = require('../node_modules/mysql2/promise');
const path = require('path');
require('../node_modules/dotenv').config({ path: path.join(__dirname, '..', '.env') });

async function migrate() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'jalaram_travelers',
    port: Number(process.env.DB_PORT) || 3306,
    multipleStatements: true
  });

  console.log('--- Starting Vehicle Categories Migration ---');

  // 1. Create vehicle_categories table
  await conn.query(`
    CREATE TABLE IF NOT EXISTS vehicle_categories (
      category_id INT PRIMARY KEY AUTO_INCREMENT,
      category_name VARCHAR(100) NOT NULL,
      brand VARCHAR(50) NOT NULL,
      model VARCHAR(50) NOT NULL,
      variant VARCHAR(50) NULL,
      seats INT NOT NULL,
      price_per_km DECIMAL(10,2) NOT NULL,
      image VARCHAR(255) NULL,
      gallery TEXT NULL,
      description TEXT NULL,
      status ENUM('Active','Inactive') DEFAULT 'Active',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);
  console.log('1. vehicle_categories table ready.');

  // 2. Add category_id to taxis if missing
  const [taxiCols] = await conn.query(`SHOW COLUMNS FROM taxis LIKE 'category_id';`);
  if (taxiCols.length === 0) {
    await conn.query(`ALTER TABLE taxis ADD COLUMN category_id INT NULL AFTER taxi_id;`);
    console.log('2. Added category_id to taxis.');
  }

  // 3. Add category_id to bookings if missing
  const [bookingCols] = await conn.query(`SHOW COLUMNS FROM bookings LIKE 'category_id';`);
  if (bookingCols.length === 0) {
    await conn.query(`ALTER TABLE bookings ADD COLUMN category_id INT NULL AFTER booking_id;`);
    console.log('3. Added category_id to bookings.');
  }

  // 4. Seed / migrate existing physical taxis into vehicle_categories
  const categoriesToSeed = [
    {
      category_name: 'Swift Dzire',
      brand: 'Maruti Suzuki',
      model: 'Dzire',
      variant: '2023',
      seats: 4,
      price_per_km: 13.50,
      image: 'vehicles/dzire.jpg',
      description: 'Comfortable 4-seater compact sedan for city and highway travel.',
      taxi_ids: [1]
    },
    {
      category_name: 'Innova Crysta Luxury',
      brand: 'Toyota',
      model: 'Innova Crysta',
      variant: '2.4 VX',
      seats: 7,
      price_per_km: 21.00,
      image: 'vehicles/innova.jpg',
      description: 'Spacious 7-seater premium MPV for long family tours.',
      taxi_ids: [2]
    },
    {
      category_name: 'Ertiga Smart Hybrid',
      brand: 'Maruti Suzuki',
      model: 'Ertiga',
      variant: 'ZXI',
      seats: 6,
      price_per_km: 16.00,
      image: 'vehicles/ertiga.jpg',
      description: 'Reliable 6-seater MUV with smart hybrid fuel efficiency.',
      taxi_ids: [3]
    },
    {
      category_name: 'Hyundai Aura Executive',
      brand: 'Hyundai',
      model: 'Aura',
      variant: 'SX CNG',
      seats: 4,
      price_per_km: 12.00,
      image: 'vehicles/aura.jpg',
      description: 'Economical 4-seater sedan ideal for city rides and short intercity trips.',
      taxi_ids: [4]
    },
    {
      category_name: 'Mahindra XUV700 Royal',
      brand: 'Mahindra',
      model: 'XUV700',
      variant: 'AX7',
      seats: 7,
      price_per_km: 24.00,
      image: 'vehicles/xuv700.jpg',
      description: 'Luxurious 7-seater SUV with panoramic view and premium comfort.',
      taxi_ids: [5]
    },
    {
      category_name: 'BMW X7',
      brand: 'BMW',
      model: 'X7',
      variant: 'xDrive',
      seats: 7,
      price_per_km: 25.00,
      image: 'vehicles/bmw_x7.jpg',
      description: 'Ultra-luxury premium 7-seater SUV for high-end travel experiences.',
      taxi_ids: [8, 13]
    },
    {
      category_name: 'Swift Black',
      brand: 'Maruti Suzuki',
      model: 'Swift',
      variant: 'Black Edition',
      seats: 4,
      price_per_km: 12.00,
      image: 'vehicles/WhatsApp-Image-2026-11-25-at-6-1795611784962-579050.jpeg',
      description: 'Sporty 4-seater hatchback with sleek black styling.',
      taxi_ids: [21, 22]
    }
  ];

  for (const cat of categoriesToSeed) {
    // Check if category exists
    const [existing] = await conn.query(
      `SELECT category_id FROM vehicle_categories WHERE category_name = ? LIMIT 1`,
      [cat.category_name]
    );
    let catId;
    if (existing.length > 0) {
      catId = existing[0].category_id;
      console.log(`Category "${cat.category_name}" already exists with ID ${catId}`);
    } else {
      const [insertRes] = await conn.query(
        `INSERT INTO vehicle_categories (category_name, brand, model, variant, seats, price_per_km, image, description, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Active')`,
        [cat.category_name, cat.brand, cat.model, cat.variant, cat.seats, cat.price_per_km, cat.image, cat.description]
      );
      catId = insertRes.insertId;
      console.log(`Created category "${cat.category_name}" with ID ${catId}`);
    }

    // Update matching taxis
    if (cat.taxi_ids && cat.taxi_ids.length > 0) {
      for (const tId of cat.taxi_ids) {
        await conn.query(`UPDATE taxis SET category_id = ? WHERE taxi_id = ?`, [catId, tId]);
      }
    }
  }

  // In case there are any other taxis with category_id IS NULL:
  const [unlinkedTaxis] = await conn.query(`SELECT taxi_id, taxi_name, brand, model, seats, price_per_km, image FROM taxis WHERE category_id IS NULL`);
  for (const ut of unlinkedTaxis) {
    // Create a category for any orphaned taxi
    const [ins] = await conn.query(
      `INSERT INTO vehicle_categories (category_name, brand, model, seats, price_per_km, image, status)
       VALUES (?, ?, ?, ?, ?, ?, 'Active')`,
      [ut.taxi_name, ut.brand, ut.model, ut.seats, ut.price_per_km, ut.image]
    );
    await conn.query(`UPDATE taxis SET category_id = ? WHERE taxi_id = ?`, [ins.insertId, ut.taxi_id]);
    console.log(`Auto-linked orphan taxi ${ut.taxi_id} (${ut.taxi_name}) to new category ID ${ins.insertId}`);
  }

  // 5. Backfill bookings.category_id from assigned taxi's category_id
  await conn.query(`
    UPDATE bookings b
    JOIN taxis t ON b.taxi_id = t.taxi_id
    SET b.category_id = t.category_id
    WHERE b.category_id IS NULL;
  `);
  console.log('5. Backfilled bookings.category_id from assigned taxis.');

  // 6. Add foreign key constraints if not present
  try {
    const [fkTaxi] = await conn.query(`
      SELECT CONSTRAINT_NAME FROM information_schema.TABLE_CONSTRAINTS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'taxis' AND CONSTRAINT_NAME = 'fk_taxi_category'
    `);
    if (fkTaxi.length === 0) {
      await conn.query(`ALTER TABLE taxis ADD CONSTRAINT fk_taxi_category FOREIGN KEY (category_id) REFERENCES vehicle_categories(category_id) ON DELETE RESTRICT`);
      console.log('6. Added fk_taxi_category constraint.');
    }
  } catch (err) {
    console.warn('Note on fk_taxi_category:', err.message);
  }

  try {
    const [fkBooking] = await conn.query(`
      SELECT CONSTRAINT_NAME FROM information_schema.TABLE_CONSTRAINTS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'bookings' AND CONSTRAINT_NAME = 'fk_booking_category'
    `);
    if (fkBooking.length === 0) {
      await conn.query(`ALTER TABLE bookings ADD CONSTRAINT fk_booking_category FOREIGN KEY (category_id) REFERENCES vehicle_categories(category_id) ON DELETE SET NULL`);
      console.log('7. Added fk_booking_category constraint.');
    }
  } catch (err) {
    console.warn('Note on fk_booking_category:', err.message);
  }

  console.log('--- Migration completed successfully ---');
  await conn.end();
}

migrate().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});
