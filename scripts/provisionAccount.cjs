require('../config/loadEnv.cjs');

const bcrypt = require('bcryptjs');
const db = require('../config/db.cjs');

const [id, fullName, email, role = 'student'] = process.argv.slice(2);
const password = process.env.CAMPUSCARE_PROVISION_PASSWORD;
const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

const validInput = (
  typeof id === 'string' &&
  /^[a-zA-Z0-9-]{1,20}$/.test(id) &&
  typeof fullName === 'string' &&
  fullName.trim().length > 0 &&
  fullName.trim().length <= 100 &&
  /^[^\s@]+@wmsu\.edu\.ph$/i.test(normalizedEmail) &&
  ['student', 'staff', 'admin', 'superadmin'].includes(role) &&
  typeof password === 'string' &&
  password.length >= 8 &&
  Buffer.byteLength(password, 'utf8') <= 72
);

const provisionAccount = async () => {
  if (!validInput) {
    throw new Error(
      'Usage: npm run account:add -- <id> "<full name>" <wmsu-email> [student|staff|admin|superadmin]. Set CAMPUSCARE_PROVISION_PASSWORD to an 8-72 byte password first.'
    );
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const client = await db.connect();
  let transactionStarted = false;
  try {
    await client.query('BEGIN');
    transactionStarted = true;
    await client.query(
      `INSERT INTO users
         (id, full_name, email, password_hash, role, department_id, is_active, must_change_password)
       VALUES ($1, $2, $3, $4, $5, NULL, TRUE, $6)`,
      [id.trim(), fullName.trim(), normalizedEmail, passwordHash, role, role !== 'student']
    );
    await client.query(
      `INSERT INTO user_account_audit (target_user_id, action, target_role)
       VALUES ($1, 'created', $2)`,
      [id.trim(), role]
    );
    await client.query('COMMIT');
    transactionStarted = false;
  } catch (error) {
    if (transactionStarted) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error('Account provisioning rollback error:', rollbackError);
      }
    }
    throw error;
  } finally {
    client.release();
  }
  console.log(`Provisioned ${role} account ${id.trim()}.`);
};

provisionAccount()
  .catch((error) => {
    const message = error.constraint === 'users_single_active_superadmin_idx'
      ? 'An active Super Admin account already exists.'
      : error.code === '23505'
        ? 'That ID or email is already in use.'
        : error.message;
    console.error('Account provisioning failed:', message);
    process.exitCode = 1;
  })
  .finally(() => db.end());