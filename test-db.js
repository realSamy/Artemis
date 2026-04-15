const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://artemis:artemis_db_secret@localhost:5432/artemis'
});

async function run() {
  try {
    const res = await pool.query("SELECT time_bucket('1 minute', timestamp) AS bucket, COUNT(*) as count FROM audit_log GROUP BY bucket ORDER BY bucket DESC LIMIT 10;");
    console.log(res.rows);
  } catch(e) {
    console.log("Error:", e.message)
  }
  pool.end();
}
run();
