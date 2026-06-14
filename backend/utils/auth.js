// Authentication Utilities & Session Manager

const crypto = require('crypto');
const logger = require('./logger');

// In-memory session store (mapping Token -> User Data)
const sessions = new Map();

// Session expiry duration (from env or defaulting to 24 hours)
const SESSION_EXPIRY = parseInt(process.env.SESSION_EXPIRY_MS) || 24 * 60 * 60 * 1000;

// PBKDF2 password hashing helper
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
  return `${salt}:${hash}`;
}

// PBKDF2 password verification helper
function verifyPassword(password, storedPassword) {
  try {
    const [salt, originalHash] = storedPassword.split(':');
    const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
    return hash === originalHash;
  } catch (err) {
    logger.error('Error verifying password:', err.message);
    return false;
  }
}

// Cookie parser utility
function parseCookies(req) {
  const list = {};
  const rc = req.headers.cookie;

  if (rc) {
    rc.split(';').forEach(cookie => {
      const parts = cookie.split('=');
      list[parts.shift().trim()] = decodeURIComponent(parts.join('='));
    });
  }

  return list;
}

// Session Management Functions
function createSession(userId, username, email) {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = Date.now() + SESSION_EXPIRY;
  
  const sessionData = {
    userId,
    username,
    email,
    expiresAt
  };
  
  sessions.set(token, sessionData);
  logger.info(`Session created for user ID ${userId} (token ends with ...${token.substring(24)})`);
  return { token, expiresAt };
}

function getSession(token) {
  if (!token) return null;
  const session = sessions.get(token);
  if (!session) return null;
  
  // Check if session has expired
  if (Date.now() > session.expiresAt) {
    logger.warn(`Session for user ${session.userId} has expired.`);
    sessions.delete(token);
    return null;
  }
  
  return session;
}

function destroySession(token) {
  if (!token) return;
  const session = sessions.get(token);
  if (session) {
    sessions.delete(token);
    logger.info(`Session destroyed for user ID ${session.userId}`);
  }
}

// Middleware Helper to authenticate API requests
function requireAuth(req, res) {
  const cookies = parseCookies(req);
  const token = cookies['session_token'];
  const session = getSession(token);
  
  if (!session) {
    res.writeHead(401, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Unauthorized. Please login first.' }));
    return null;
  }
  
  // Return the active session data
  return session;
}

module.exports = {
  hashPassword,
  verifyPassword,
  parseCookies,
  createSession,
  getSession,
  destroySession,
  requireAuth,
  sessions
};
