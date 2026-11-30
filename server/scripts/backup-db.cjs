const mysql = require('../node_modules/mysql2/promise');
const fs = require('fs');
const path = require('path');
require('../node_modules/dotenv').config({ path: path.join(__dirname, '..', '.env') });

async function backup() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'jalaram_travelers',
    port: Number(process.env.DB_PORT) || 3306
  });

  const [tables] = await conn.query('SHOW TABLES');
  const tableKey = Object.keys(tables[0])[0];
  let dump = '-- Jalaram Travelers Pre-Category-Migration Backup\n-- Date: ' + new Date().toISOString() + '\n\nSET FOREIGN_KEY_CHECKS=0;\n\n';

  for (const row of tables) {
    const tableName = row[tableKey];
    const [[createRes]] = await conn.query('SHOW CREATE TABLE `' + tableName + '`');
    dump += 'DROP TABLE IF EXISTS `' + tableName + '`;\n' + createRes['Create Table'] + ';\n\n';
    
    const [rows] = await conn.query('SELECT * FROM `' + tableName + '`');
    if (rows.length > 0) {
      dump += 'INSERT INTO `' + tableName + '` VALUES\n';
      const values = rows.map(r => '(' + Object.values(r).map(v => {
        if (v === null) return 'NULL';
        if (typeof v === 'number') return v;
        if (v instanceof Date) return "'" + v.toISOString().slice(0, 19).replace('T', ' ') + "'";
        return "'" + String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
      }).join(', ') + ')');
      dump += values.join(',\n') + ';\n\n';
    }
  }

  dump += 'SET FOREIGN_KEY_CHECKS=1;\n';

  const backupDir = path.join(__dirname, '..', '..', 'database', 'backups');
  if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });
  const filename = `pre_category_migration_${Date.now()}.sql`;
  fs.writeFileSync(path.join(backupDir, filename), dump, 'utf8');
  console.log('Database backup successfully saved to: database/backups/' + filename);
  await conn.end();
}

backup().catch(err => { console.error('Backup failed:', err); process.exit(1); });
