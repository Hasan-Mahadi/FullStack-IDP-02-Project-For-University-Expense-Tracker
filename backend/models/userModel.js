// User Model (Oracle Database & Mock Store Dual-Path)

const db = require('../config/db');
const logger = require('../utils/logger');

// Find user by email address
async function findByEmail(email) {
  if (db.isMock) {
    const user = db.mockDb.users.find(u => u.email.toLowerCase() === email.toLowerCase());
    return user || null;
  }
  
  const sql = `SELECT id, username, email, password_hash, created_at FROM USERS WHERE LOWER(email) = :email`;
  const result = await db.execute(sql, [email.toLowerCase()]);
  
  if (result.rows && result.rows.length > 0) {
    const row = result.rows[0];
    return {
      id: row.ID,
      username: row.USERNAME,
      email: row.EMAIL,
      password_hash: row.PASSWORD_HASH,
      created_at: row.CREATED_AT
    };
  }
  return null;
}

// Find user by username
async function findByUsername(username) {
  if (db.isMock) {
    const user = db.mockDb.users.find(u => u.username.toLowerCase() === username.toLowerCase());
    return user || null;
  }
  
  const sql = `SELECT id, username, email, password_hash, created_at FROM USERS WHERE LOWER(username) = :username`;
  const result = await db.execute(sql, [username.toLowerCase()]);
  
  if (result.rows && result.rows.length > 0) {
    const row = result.rows[0];
    return {
      id: row.ID,
      username: row.USERNAME,
      email: row.EMAIL,
      password_hash: row.PASSWORD_HASH,
      created_at: row.CREATED_AT
    };
  }
  return null;
}

// Create a new User and auto-create default Settings
async function createUser(username, email, passwordHash) {
  if (db.isMock) {
    const newId = db.mockDb.users.length > 0 
      ? Math.max(...db.mockDb.users.map(u => u.id)) + 1 
      : 1;
      
    const newUser = {
      id: newId,
      username,
      email,
      password_hash: passwordHash,
      created_at: new Date()
    };
    
    db.mockDb.users.push(newUser);
    
    // Auto-create default settings
    db.mockDb.settings.push({
      id: db.mockDb.settings.length > 0 ? Math.max(...db.mockDb.settings.map(s => s.id)) + 1 : 1,
      user_id: newId,
      reminder_enabled: 0,
      reminder_interval_hours: 1,
      alarm_sound: 'digital_watch',
      currency: 'USD',
      updated_at: new Date()
    });
    
    return newUser;
  }
  
  const oracledb = require('oracledb');
  
  // 1. Insert User and return the generated ID
  const userSql = `
    INSERT INTO USERS (username, email, password_hash)
    VALUES (:username, :email, :password_hash)
    RETURNING id INTO :id
  `;
  
  const userBinds = {
    username,
    email,
    password_hash: passwordHash,
    id: { type: oracledb.NUMBER, dir: oracledb.BIND_OUT }
  };
  
  const result = await db.execute(userSql, userBinds);
  const newUserId = result.outBinds.id[0];
  
  // 2. Insert Default Settings for the new user
  const settingsSql = `
    INSERT INTO SETTINGS (user_id, reminder_enabled, reminder_interval_hours, alarm_sound, currency)
    VALUES (:user_id, 0, 1, 'digital_watch', 'USD')
  `;
  
  await db.execute(settingsSql, [newUserId]);
  
  return {
    id: newUserId,
    username,
    email,
    created_at: new Date()
  };
}

module.exports = {
  findByEmail,
  findByUsername,
  createUser
};
