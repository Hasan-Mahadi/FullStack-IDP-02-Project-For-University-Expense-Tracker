// Authentication Controller (Zero-Framework)

const userModel = require('../models/userModel');
const auth = require('../utils/auth');
const logger = require('../utils/logger');

// POST /api/auth/register
async function register(req, res) {
  const { username, email, password } = req.body;
  
  // 1. Validation
  if (!username || !email || !password) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'All fields are required' }));
    return;
  }
  
  if (username.length < 3) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Username must be at least 3 characters long' }));
    return;
  }
  
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Invalid email address format' }));
    return;
  }
  
  if (password.length < 6) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Password must be at least 6 characters long' }));
    return;
  }
  
  try {
    // 2. Check duplicate username or email
    const existingUserByEmail = await userModel.findByEmail(email);
    if (existingUserByEmail) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Email is already registered' }));
      return;
    }
    
    const existingUserByUsername = await userModel.findByUsername(username);
    if (existingUserByUsername) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Username is already taken' }));
      return;
    }
    
    // 3. Hash password and insert
    const passwordHash = auth.hashPassword(password);
    const newUser = await userModel.createUser(username, email, passwordHash);
    
    logger.success(`User registered successfully: ${username} (${email})`);
    
    res.writeHead(201, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ 
      message: 'Registration successful. You can now log in.',
      user: { id: newUser.id, username: newUser.username, email: newUser.email }
    }));
  } catch (err) {
    logger.error('Error during registration:', err.message);
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Server error during registration' }));
  }
}

// POST /api/auth/login
async function login(req, res) {
  const { email, password } = req.body;
  
  if (!email || !password) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Email and password are required' }));
    return;
  }
  
  try {
    // 1. Find user by email
    const user = await userModel.findByEmail(email);
    if (!user) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid email or password' }));
      return;
    }
    
    // 2. Verify password
    const isPasswordValid = auth.verifyPassword(password, user.password_hash);
    if (!isPasswordValid) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid email or password' }));
      return;
    }
    
    // 3. Create session
    const { token, expiresAt } = auth.createSession(user.id, user.username, user.email);
    
    // 4. Set cookie (HttpOnly for security)
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Set-Cookie': `session_token=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=86400;`, // 24 hour expiry
    });
    
    res.end(JSON.stringify({
      message: 'Login successful',
      user: { id: user.id, username: user.username, email: user.email }
    }));
    
  } catch (err) {
    logger.error('Error during login:', err.message);
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Server error during login' }));
  }
}

// POST /api/auth/logout
async function logout(req, res) {
  const cookies = auth.parseCookies(req);
  const token = cookies['session_token'];
  
  if (token) {
    auth.destroySession(token);
  }
  
  // Clear the cookie by setting Max-Age=0
  res.writeHead(200, {
    'Content-Type': 'application/json',
    'Set-Cookie': 'session_token=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0;'
  });
  
  res.end(JSON.stringify({ message: 'Logout successful' }));
}

module.exports = {
  register,
  login,
  logout
};
