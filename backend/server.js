// Framework-Free HTTP Server & Application Bootstrapper
// Native Node.js HTTP Server

const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

// 1. Natively Load Environment Configurations (.env)
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  const content = fs.readFileSync(envPath, 'utf8');
  content.split(/\r?\n/).forEach(line => {
    const cleanedLine = line.split('#')[0].trim();
    if (!cleanedLine) return;
    const parts = cleanedLine.split('=');
    if (parts.length >= 2) {
      const key = parts[0].trim();
      let val = parts.slice(1).join('=').trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      process.env[key] = val;
    }
  });
}

const db = require('./config/db');
const router = require('./routes/router');
const auth = require('./utils/auth');
const logger = require('./utils/logger');

// 2. Import Controllers
const authController = require('./controllers/authController');
const expenseController = require('./controllers/expenseController');
const dashboardController = require('./controllers/dashboardController');
const reportController = require('./controllers/reportController');
const settingsController = require('./controllers/settingsController');

// 3. Register REST API Routes
// Authentication
router.post('/api/auth/register', authController.register);
router.post('/api/auth/login', authController.login);
router.post('/api/auth/logout', authController.logout);

// Expense Management
router.get('/api/expenses', expenseController.getExpenses);
router.post('/api/expenses', expenseController.addExpense);
router.put('/api/expenses/:id', expenseController.updateExpense);
router.delete('/api/expenses/:id', expenseController.deleteExpense);

// Dashboard Details
router.get('/api/dashboard/summary', dashboardController.getSummary);

// Settings Configurations
router.get('/api/settings', settingsController.getSettings);
router.put('/api/settings', settingsController.updateSettings);

// Reports Generation
router.get('/api/reports/csv', reportController.getCsvReport);
router.get('/api/reports/pdf', reportController.getPdfReport);

// 4. Static File serving implementation
const MIME_TYPES = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg'
};

function serveStaticFile(req, res, pathname) {
  // Normalize pathname to prevent directory traversal vulnerability
  let safePath = path.normalize(pathname).replace(/^(\.\.[\/\\])+/, '');
  
  if (safePath === '/' || safePath === '\\') {
    safePath = '/login.html';
  }

  const filePath = path.join(__dirname, '../frontend', safePath);

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      logger.warn(`Static file not found: ${pathname} mapped to ${filePath}`);
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('404 Not Found');
      return;
    }

    const cookies = auth.parseCookies(req);
    const sessionToken = cookies['session_token'];
    const session = auth.getSession(sessionToken);

    // Protected Static Route Guard: User must be logged in to view dashboard
    if (safePath.endsWith('index.html')) {
      if (!session) {
        logger.info('Redirecting unauthenticated user to login page');
        res.writeHead(302, { 'Location': '/login.html' });
        res.end();
        return;
      }
    }

    // Authenticated Redirect: Redirect logged-in users away from Auth pages to Dashboard
    if (safePath.endsWith('login.html') || safePath.endsWith('register.html')) {
      if (session) {
        logger.info(`User ${session.userId} already logged in. Redirecting to dashboard.`);
        res.writeHead(302, { 'Location': '/index.html' });
        res.end();
        return;
      }
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    // Prevent caching for HTML/JS/CSS to ensure changes are loaded immediately
    const cacheControl = ['.html', '.js', '.css'].includes(ext) 
      ? 'no-store, no-cache, must-revalidate, proxy-revalidate'
      : 'public, max-age=86400';

    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': stats.size,
      'Cache-Control': cacheControl
    });

    const stream = fs.createReadStream(filePath);
    stream.pipe(res);
  });
}

// 5. Initialize Server Listener
const PORT = process.env.PORT || 3000;

const server = http.createServer(async (req, res) => {
  const startTime = Date.now();
  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;

  // Log all HTTP operations
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    logger.http(req.method, req.url, res.statusCode, duration);
  });

  // A. Check if the route is an API endpoint
  if (pathname.startsWith('/api/')) {
    const routed = await router.dispatch(req, res);
    if (!routed) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: `API Route ${req.method} ${pathname} not found` }));
    }
  } else {
    // B. Otherwise, treat as static asset request
    serveStaticFile(req, res, pathname);
  }
});

// Bootstrapper
async function start() {
  // Initialize Database Pool
  await db.initialize();
  
  // Start server
  server.listen(PORT, () => {
    logger.success(`=======================================================`);
    logger.success(` DAILY EXPENSE TRACKER RUNNING ON http://localhost:${PORT} `);
    logger.success(` Mode: ${db.isMock ? 'Mock Database Fallback' : 'Oracle Production DB'} `);
    logger.success(`=======================================================`);
  });
}

start();
