require('./config/loadEnv.cjs');

const express = require('express');
const path = require('node:path');
const db = require('./config/db.cjs');
const logDatabaseError = require('./config/dbError.cjs');
const authRoutes = require('./routes/authRoutes.cjs');
const complaintRoutes = require('./routes/complaintRoutes.cjs');
const noticeRoutes = require('./routes/noticeRoutes.cjs');
const settingsRoutes = require('./routes/settingsRoutes.cjs');
const csrfProtection = require('./middleware/csrfProtection.cjs');
const { authenticateSession, authorizeRoles } = require('./middleware/authMiddleware.cjs');
const { ADMIN_ROLES } = require('./middleware/rolePermissions.cjs');

const app = express();
const distDirectory = path.join(__dirname, 'dist');
const requireAdmin = [authenticateSession, authorizeRoles(...ADMIN_ROLES)];
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
app.use('/api', csrfProtection);
app.use(express.json({ limit: '3mb' }));

app.use('/api/auth', authRoutes);
app.use('/api/complaints', complaintRoutes);
app.use('/api/notices', noticeRoutes);
app.use('/api/settings', settingsRoutes);

app.get('/api/health', async (req, res) => {
  try {
    await db.query('SELECT 1');
    return res.json({ status: 'ok', database: 'connected' });
  } catch (error) {
    logDatabaseError('Health check database error', error);
    return res.status(503).json({ status: 'error', database: 'unavailable' });
  }
});

require('./routes/AnalyticsRoutes.cjs')({ app, pool: db, requireAdmin });

app.use(express.static(distDirectory));
app.use((req, res, next) => {
  if (req.method !== 'GET' || req.path.startsWith('/api/')) {
    return next();
  }

  return res.sendFile(path.join(distDirectory, 'index.html'), (error) => {
    if (error) next(error);
  });
});

const port = Number(process.env.PORT || 5000);

db.query('SELECT 1')
  .then(() => {
    app.listen(port, () => {
      console.log(`CampusCare API listening on port ${port}; PostgreSQL connected.`);
    });
  })
  .catch(async (error) => {
    logDatabaseError('Unable to start CampusCare API because PostgreSQL is unavailable', error);
    await db.end();
    process.exitCode = 1;
  });