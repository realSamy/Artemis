const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://artemis:artemis_db_secret@localhost:5432/artemis'
});

async function run() {
  try {
    const res = await pool.query("SELECT agent_name, COUNT(*) as count FROM audit_log WHERE timestamp >= NOW() - INTERVAL '24 hours' GROUP BY agent_name;");
    console.log(res.rows);
  } catch(e) {
    console.log("Error:", e.message)
  }
  pool.end();
}
run();
