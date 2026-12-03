const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config();

const useSsl = process.env.DB_SSL === 'true' || process.env.DB_SSL === '1';

const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '3306', 10),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'jalaram_travelers',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  decimalNumbers: true,
  multipleStatements: true,
  ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {})
};

let pool;

try {
  pool = mysql.createPool(dbConfig);
  if (pool && typeof pool.on === 'function') {
    pool.on('error', (err) => {
      console.error('⚠️ [MySQL Pool Error]:', err.message);
    });
  }
} catch (err) {
  console.error('Failed to create MySQL pool:', err);
}

/**
 * Initialize database and tables automatically if needed
 */
async function initDatabase() {
  let connection;
  try {
    const baseConnOptions = {
      host: dbConfig.host,
      port: dbConfig.port,
      user: dbConfig.user,
      password: dbConfig.password,
      multipleStatements: true,
      ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {})
    };

    try {
      // Try connecting without database to create DB if needed (works on local MySQL)
      connection = await mysql.createConnection(baseConnOptions);
      await connection.query(`CREATE DATABASE IF NOT EXISTS \`${dbConfig.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`);
      await connection.changeUser({ database: dbConfig.database });
    } catch (createDbErr) {
      // Managed cloud MySQL providers often pre-create the DB and restrict CREATE DATABASE
      if (connection) {
        await connection.end().catch(() => {});
      }
      connection = await mysql.createConnection({
        ...baseConnOptions,
        database: dbConfig.database
      });
    }

    // Check if admins table exists
    const [tables] = await connection.query(`SHOW TABLES LIKE 'admins';`);
    if (tables.length === 0) {
      console.log('🔄 Initializing MySQL Schema & Seed Data for Jalaram Travelers...');
      const schemaPath = path.join(__dirname, '../../database/schema.sql');
      const seedPath = path.join(__dirname, '../../database/seed.sql');

      const sanitizeSqlForTargetDb = (sqlText) =>
        sqlText
          .replace(/CREATE\s+DATABASE\s+IF\s+NOT\s+EXISTS[\s\S]*?;/gi, '')
          .replace(/USE\s+`?jalaram_travelers`?\s*;/gi, '');

      if (fs.existsSync(schemaPath)) {
        const schemaSql = sanitizeSqlForTargetDb(fs.readFileSync(schemaPath, 'utf8'));
        await connection.query(schemaSql);
        console.log('✅ Schema created successfully.');
      }

      if (fs.existsSync(seedPath)) {
        const seedSql = sanitizeSqlForTargetDb(fs.readFileSync(seedPath, 'utf8'));
        await connection.query(seedSql);
        console.log('✅ Seed data inserted successfully.');
      }
    } else {
      console.log('✅ MySQL Database tables verified.');
      try {
        // Ensure gallery column exists in taxis table
        const [columns] = await connection.query(`SHOW COLUMNS FROM taxis LIKE 'gallery';`);
        if (columns.length === 0) {
          await connection.query(`ALTER TABLE taxis ADD COLUMN gallery TEXT NULL AFTER image;`);
          console.log('✅ Added gallery column to taxis table.');
        }

        // Ensure end_date column exists in bookings table
        const [endDateCols] = await connection.query(`SHOW COLUMNS FROM bookings LIKE 'end_date';`);
        if (endDateCols.length === 0) {
          await connection.query(`ALTER TABLE bookings ADD COLUMN end_date DATE NULL AFTER booking_date;`);
          console.log('✅ Added end_date column to bookings table.');
        }

        // Ensure return_time column exists in bookings table
        const [returnTimeCols] = await connection.query(`SHOW COLUMNS FROM bookings LIKE 'return_time';`);
        if (returnTimeCols.length === 0) {
          await connection.query(`ALTER TABLE bookings ADD COLUMN return_time TIME NULL AFTER end_date;`);
          console.log('✅ Added return_time column to bookings table.');
        }

        // Ensure rate_per_km column exists in bookings table (rate snapshot at booking time)
        const [rateCols] = await connection.query(`SHOW COLUMNS FROM bookings LIKE 'rate_per_km';`);
        if (rateCols.length === 0) {
          await connection.query(`ALTER TABLE bookings ADD COLUMN rate_per_km DECIMAL(10,2) NULL AFTER distance_km;`);
          console.log('✅ Added rate_per_km column to bookings table.');
        }

        // Ensure chargeable_days and driver_allowance columns exist in bookings table
        const [daysCols] = await connection.query(`SHOW COLUMNS FROM bookings LIKE 'chargeable_days';`);
        if (daysCols.length === 0) {
          await connection.query(`ALTER TABLE bookings ADD COLUMN chargeable_days INT NULL DEFAULT 1 AFTER rate_per_km;`);
          console.log('✅ Added chargeable_days column to bookings table.');
        }
        const [allowanceCols] = await connection.query(`SHOW COLUMNS FROM bookings LIKE 'driver_allowance';`);
        if (allowanceCols.length === 0) {
          await connection.query(`ALTER TABLE bookings ADD COLUMN driver_allowance DECIMAL(10,2) NULL DEFAULT 0.00 AFTER chargeable_days;`);
          console.log('✅ Added driver_allowance column to bookings table.');
        }

        // Ensure vehicle_categories table exists
        await connection.query(`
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

        // Ensure category_id column exists in taxis table
        const [taxiCatCols] = await connection.query(`SHOW COLUMNS FROM taxis LIKE 'category_id';`);
        if (taxiCatCols.length === 0) {
          await connection.query(`ALTER TABLE taxis ADD COLUMN category_id INT NULL AFTER taxi_id;`);
          console.log('✅ Added category_id column to taxis table.');
        }

        // Ensure category_id column exists in bookings table
        const [bookingCatCols] = await connection.query(`SHOW COLUMNS FROM bookings LIKE 'category_id';`);
        if (bookingCatCols.length === 0) {
          await connection.query(`ALTER TABLE bookings ADD COLUMN category_id INT NULL AFTER booking_id;`);
          console.log('✅ Added category_id column to bookings table.');
        }

        // Backfill any historical bookings where rate_per_km is NULL from the assigned physical taxi's rate
        await connection.query(`
          UPDATE bookings b
          JOIN taxis t ON b.taxi_id = t.taxi_id
          SET b.rate_per_km = t.price_per_km
          WHERE b.rate_per_km IS NULL;
        `);

        // Ensure active drivers are not permanently locked in 'Unavailable'
        await connection.query(`UPDATE drivers SET availability = 'Available' WHERE status = 'Active';`);

        // Ensure bookings table supports zero/null distance and amount
        try {
          await connection.query(`ALTER TABLE bookings MODIFY COLUMN distance_km DECIMAL(10,2) NULL DEFAULT 0.00;`);
          await connection.query(`ALTER TABLE bookings MODIFY COLUMN total_amount DECIMAL(10,2) NULL DEFAULT 0.00;`);
        } catch (alterErr) {
          // Ignore if already modified or table doesn't exist yet
        }
      } catch (colErr) {
        console.warn('Note on table column modifications:', colErr.message);
      }
    }

    console.log(`🚀 Connected to MySQL Database [${dbConfig.database}] on ${dbConfig.host}:${dbConfig.port}`);
  } catch (error) {
    console.error('⚠️ MySQL Connection / Initialization Warning:', error.message);
    console.error('👉 Please make sure MySQL service is running and credentials in .env are correct.');
  } finally {
    if (connection) await connection.end();
  }
}

/**
 * Helper to execute standard SQL queries
 */
async function query(sql, params) {
  if (!pool) {
    throw new Error('Database pool not initialized. Please verify MySQL service.');
  }
  const [results] = await pool.execute(sql, params);
  return results;
}

/**
 * Helper to obtain a connection from the pool (for transactions)
 */
async function getConnection() {
  if (!pool) {
    throw new Error('Database pool not initialized. Please verify MySQL service.');
  }
  return await pool.getConnection();
}

module.exports = {
  pool,
  query,
  getConnection,
  initDatabase,
  dbConfig
};
