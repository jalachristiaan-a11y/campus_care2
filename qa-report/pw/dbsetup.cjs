// QA-only DB helper: uses the project's own Postgres config (config/loadEnv + config/db).
// Actions: counts | seed <studentId> | verify <studentId> | cleanup <studentId>
// Seed marks the QA student email-verified + COR-approved SOLELY to test downstream
// complaint workflow (black-box attempt without seed is tested first and recorded).
require('../../config/loadEnv.cjs');
const db = require('../../config/db.cjs');

(async () => {
  const [action, id] = process.argv.slice(2);
  try {
    if (action === 'counts') {
      const r = await db.query(
        "SELECT role, COUNT(*)::int AS n FROM users GROUP BY role ORDER BY role",
      );
      const c = await db.query('SELECT COUNT(*)::int AS n FROM complaints');
      console.log(JSON.stringify({ usersByRole: r.rows, complaintsTotal: c.rows[0].n }));
    } else if (action === 'seed' && id) {
      const r = await db.query(
        `UPDATE users SET email_verified_at = CURRENT_TIMESTAMP, cor_status='approved'
         WHERE id=$1 AND role='student'
         RETURNING id, email, role, cor_status, (email_verified_at IS NOT NULL) AS verified`,
        [id],
      );
      console.log(JSON.stringify({ seeded: r.rows[0] || null }));
    } else if (action === 'verify' && id) {
      const u = await db.query(
        `SELECT id, email, role, cor_status, (email_verified_at IS NOT NULL) AS verified FROM users WHERE id=$1`,
        [id],
      );
      const c = await db.query('SELECT public_id, title, status FROM complaints WHERE user_id=$1 ORDER BY created_at', [id]);
      console.log(JSON.stringify({ user: u.rows[0] || null, complaints: c.rows }));
    } else if (action === 'cleanup' && id) {
      await db.query('DELETE FROM complaint_activity WHERE complaint_id IN (SELECT id FROM complaints WHERE user_id=$1)', [id]);
      await db.query('DELETE FROM student_messages WHERE sender_user_id=$1 OR recipient_user_id=$1', [id]);
      await db.query('DELETE FROM complaints WHERE user_id=$1', [id]);
      await db.query('DELETE FROM email_verification_codes WHERE user_id=$1', [id]);
      await db.query('DELETE FROM user_sessions WHERE user_id=$1', [id]);
      await db.query('DELETE FROM users WHERE id=$1', [id]);
      const left = await db.query('SELECT COUNT(*)::int AS n FROM users WHERE id=$1', [id]);
      console.log(JSON.stringify({ cleaned: id, remainingUsers: left.rows[0].n }));
    } else if (action === 'setup-plaintext') {
      const [id, email] = process.argv.slice(3);
      await db.query(`INSERT INTO users (id, full_name, email, password_hash, role, department_id, is_active, must_change_password)
        VALUES ($1,'QA Plaintext Legacy',$2,$3,'student',NULL,TRUE,FALSE)`, [id, email, process.env.QA_PLAIN_PW]);
      console.log(JSON.stringify({ created: id }));
    } else if (action === 'hashcheck') {
      const r = await db.query("SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE password_hash LIKE '$2%')::int AS bcrypt, COUNT(*) FILTER (WHERE password_hash IS NULL OR password_hash NOT LIKE '$2%')::int AS non_bcrypt FROM users");
      console.log(JSON.stringify(r.rows[0]));
    } else if (action === 'hash-plaintext') {
      // Migrate any legacy plaintext password rows to bcrypt(password-as-stored), preserving access. Prints ids only.
      const bcrypt = require('../../node_modules/bcryptjs');
      const r = await db.query("SELECT id, password_hash FROM users WHERE password_hash IS NOT NULL AND password_hash NOT LIKE '$2%'");
      const migrated = [];
      for (const row of r.rows) {
        const h = await bcrypt.hash(row.password_hash, 12);
        await db.query('UPDATE users SET password_hash=$1 WHERE id=$2', [h, row.id]);
        migrated.push(row.id);
      }
      console.log(JSON.stringify({ migratedCount: migrated.length, ids: migrated }));
    } else if (action === 'tables') {
      const r = await db.query("SELECT table_name FROM information_schema.tables WHERE table_schema='public' ORDER BY 1");
      console.log(JSON.stringify({ tables: r.rows.map((x) => x.table_name) }));
    } else if (action === 'ensure-rate-limit') {
      // Exact schema from scripts/initDatabase.cjs:139-150 (CREATE IF NOT EXISTS only;
      // deliberately NOT a full db:init migration during QA).
      await db.query(`CREATE TABLE IF NOT EXISTS request_rate_limits (
        key_hash CHAR(64) PRIMARY KEY, action VARCHAR(30) NOT NULL,
        window_started_at TIMESTAMPTZ NOT NULL,
        request_count INTEGER NOT NULL CHECK (request_count > 0),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP)`);
      await db.query('CREATE INDEX IF NOT EXISTS request_rate_limits_updated_at_idx ON request_rate_limits (updated_at)');
      const r = await db.query("SELECT COUNT(*)::int AS n FROM request_rate_limits");
      console.log(JSON.stringify({ rateLimitRows: r.rows[0].n }));
    } else if (action === 'setup-admin-suite') {
      // argv: adminId adminEmail stuAId stuAEmail stuBId stuBEmail stuCId stuCEmail publicId ; passwords via env
      const bcrypt = require('../../node_modules/bcryptjs');
      const [adminId, adminEmail, aId, aEmail, bId, bEmail, cId, cEmail, publicId] = process.argv.slice(3);
      const adminHash = await bcrypt.hash(process.env.QA_ADMIN_PASSWORD, 12);
      const stuHash = await bcrypt.hash(process.env.QA_STUDENT_PASSWORD || 'QA-Stu123!', 12);
      const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=';
      const corDoc = JSON.stringify({ name: 'qa-cor.png', type: 'image/png', data: png });
      await db.query(`INSERT INTO users (id, full_name, email, password_hash, role, department_id, is_active, must_change_password)
        VALUES ($1,'QA Admin Tester',$2,$3,'admin',NULL,TRUE,FALSE)`, [adminId, adminEmail, adminHash]);
      await db.query(`INSERT INTO users (id, full_name, email, password_hash, role, department_id, is_active, must_change_password, email_verified_at, cor_status)
        VALUES ($1,'QA Student Alpha',$2,$3,'student',NULL,TRUE,FALSE,CURRENT_TIMESTAMP,'approved')`, [aId, aEmail, stuHash]);
      await db.query(`INSERT INTO users (id, full_name, email, password_hash, role, department_id, is_active, must_change_password, cor_status, cor_submitted_at, cor_document)
        VALUES ($1,'QA Student Bravo',$2,$3,'student',NULL,TRUE,FALSE,'pending',CURRENT_TIMESTAMP,$4::jsonb)`, [bId, bEmail, stuHash, corDoc]);
      await db.query(`INSERT INTO users (id, full_name, email, password_hash, role, department_id, is_active, must_change_password, email_verified_at, cor_status, cor_submitted_at, cor_document)
        VALUES ($1,'QA Student Charlie',$2,$3,'student',NULL,TRUE,FALSE,CURRENT_TIMESTAMP,'pending',CURRENT_TIMESTAMP,$4::jsonb)`, [cId, cEmail, stuHash, corDoc]);
      const ins = await db.query(`INSERT INTO complaints (public_id, user_id, submitted_by, submitted_by_name, student_id, category, title, description, location, urgency, status, department)
        VALUES ($1,$2,$3,'QA Student Alpha',$2,'Academic Affairs','QA Admin Queue Test Complaint','QA seeded complaint for admin E2E tests. Cleaned up after.','QA Admin Location',2,'Submitted','Awaiting assignment')
        RETURNING id, public_id, status`, [publicId, aId, aEmail]);
      await db.query(`INSERT INTO complaint_activity (complaint_id, actor_user_id, actor_role, event_type, message) VALUES ($1,$2,'student','submitted','Complaint submitted.')`, [ins.rows[0].id, aId]);
      console.log(JSON.stringify({ adminId, aId, bId, cId, complaint: ins.rows[0] }));
    } else if (action === 'verify-admin-suite') {
      const ids = process.argv.slice(3, 7); const publicId = process.argv[7];
      const u = await db.query('SELECT id, role, cor_status, is_active, must_change_password FROM users WHERE id = ANY($1::text[]) ORDER BY id', [ids]);
      const c = await db.query('SELECT public_id, status, assigned_admin_id FROM complaints WHERE public_id=$1', [publicId]);
      const msgs = await db.query("SELECT COUNT(*)::int AS n FROM student_messages WHERE recipient_user_id=$1 AND subject LIKE 'QA Admin Notice%'", [ids[1]]);
      const acts = c.rows[0] ? await db.query('SELECT event_type, actor_role FROM complaint_activity a JOIN complaints c ON c.id=a.complaint_id WHERE c.public_id=$1 ORDER BY a.id', [publicId]) : { rows: [] };
      console.log(JSON.stringify({ users: u.rows, complaint: c.rows[0] || null, qaNoticesToStudentA: msgs.rows[0].n, activity: acts.rows }));
    } else if (action === 'cleanup-admin-suite') {
      const ids = process.argv.slice(3, 7); const adminId = ids[0]; const students = ids.slice(1);
      await db.query('DELETE FROM student_messages WHERE sender_user_id = ANY($1::text[]) OR recipient_user_id = ANY($1::text[])', [ids]);
      await db.query('DELETE FROM complaint_activity WHERE complaint_id IN (SELECT id FROM complaints WHERE user_id = ANY($1::text[]) OR assigned_admin_id = ANY($1::text[]))', [ids]);
      await db.query('DELETE FROM complaints WHERE user_id = ANY($1::text[])', [students]);
      await db.query('DELETE FROM user_sessions WHERE user_id = ANY($1::text[])', [ids]);
      await db.query('DELETE FROM email_verification_codes WHERE user_id = ANY($1::text[])', [ids]);
      await db.query('DELETE FROM admin_audit_log WHERE actor_user_id = ANY($1::text[])', [ids]).catch(() => {});
      await db.query('DELETE FROM users WHERE id = ANY($1::text[])', [students]);
      await db.query('DELETE FROM users WHERE id = $1', [adminId]);
      const left = await db.query('SELECT COUNT(*)::int AS n FROM users WHERE id = ANY($1::text[])', [ids]);
      console.log(JSON.stringify({ cleaned: ids, remainingUsers: left.rows[0].n }));
    } else {
      console.error('usage: counts | seed <id> | verify <id> | cleanup <id> | setup-admin-suite ... | verify-admin-suite ... | cleanup-admin-suite ...');
      process.exitCode = 2;
    }
  } finally {
    await db.end();
  }
})().catch((e) => { console.error('dbsetup error:', e.message); process.exit(1); });
