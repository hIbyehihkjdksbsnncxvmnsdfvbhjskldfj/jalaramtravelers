const { query } = require('../config/db');

async function main() {
  const cats = await query('SELECT category_id, category_name, brand, model, variant, seats, price_per_km, status FROM vehicle_categories ORDER BY category_id');
  console.log('=== VEHICLE CATEGORIES (' + cats.length + ') ===');
  for (const c of cats) {
    const cars = await query('SELECT taxi_id, vehicle_number, taxi_name, availability, status FROM taxis WHERE category_id = ? ORDER BY taxi_id', [c.category_id]);
    console.log(`[ID ${c.category_id}] ${c.category_name} (${c.brand} ${c.model}) - Rs.${c.price_per_km}/km - ${c.seats} seats - Status: ${c.status} -> ${cars.length} physical car(s):`);
    cars.forEach(car => console.log(`    * [Taxi ID ${car.taxi_id}] ${car.vehicle_number} (${car.taxi_name}) | Avail: ${car.availability} | Status: ${car.status}`));
  }

  const [stats] = await query(`
    SELECT 
      COUNT(*) as total_bookings,
      SUM(CASE WHEN category_id IS NOT NULL THEN 1 ELSE 0 END) as with_category_id,
      SUM(CASE WHEN taxi_id IS NOT NULL THEN 1 ELSE 0 END) as with_taxi_id,
      SUM(CASE WHEN rate_per_km IS NOT NULL THEN 1 ELSE 0 END) as with_rate_per_km
    FROM bookings
  `);
  console.log('\n=== BOOKINGS INTEGRITY ===');
  console.log('Total bookings:', stats.total_bookings);
  console.log('With category_id:', stats.with_category_id);
  console.log('With taxi_id:', stats.with_taxi_id);
  console.log('With rate_per_km:', stats.with_rate_per_km);

  // Remove test taxi first, then test category
  await query("DELETE FROM taxis WHERE vehicle_number = 'GJ 03 XY 7777'");
  await query("DELETE FROM vehicle_categories WHERE category_name IN ('Test Fleet Cruiser', 'Toyota Innova Hycross')");

  // Set Innova Crysta Luxury to Inactive to restore exact user setup
  await query("UPDATE vehicle_categories SET status = 'Inactive' WHERE category_id = 2");

  // Backfill any missing category_id on bookings from taxis
  await query(`
    UPDATE bookings b
    JOIN taxis t ON b.taxi_id = t.taxi_id
    SET b.category_id = t.category_id
    WHERE b.category_id IS NULL AND t.category_id IS NOT NULL
  `);

  // Re-check stats
  const [updatedStats] = await query(`
    SELECT 
      COUNT(*) as total_bookings,
      SUM(CASE WHEN category_id IS NOT NULL THEN 1 ELSE 0 END) as with_category_id,
      SUM(CASE WHEN taxi_id IS NOT NULL THEN 1 ELSE 0 END) as with_taxi_id,
      SUM(CASE WHEN rate_per_km IS NOT NULL THEN 1 ELSE 0 END) as with_rate_per_km
    FROM bookings
  `);
  console.log('\n=== RECHECKED BOOKINGS INTEGRITY ===');
  console.log(updatedStats);

  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
