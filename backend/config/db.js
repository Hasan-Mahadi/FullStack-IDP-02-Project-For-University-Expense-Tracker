// Database Configuration Module
// Supports native Oracle Database connection pool and a high-fidelity in-memory Mock DB fallback

const logger = require('../utils/logger');

let connectionPool = null;
let isMock = false;

// Mock database storage in memory (pre-seeded with data matching seed.sql)
const mockDb = {
  users: [
    {
      id: 1,
      username: 'demouser',
      email: 'demo@demo.com',
      password_hash: 'e1f82f763a8e97bd:96c74199f05d12106603d53dc0468827a008eb53cb1cfdcc6531cd5d3fcfc979f651cdba1b06ad3e722947fef63b2866b8695a87aacf4a80042defc542139feb',
      created_at: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    }
  ],
  categories: [
    { id: 1, name: 'Food', color: '#EF4444' },
    { id: 2, name: 'Transport', color: '#3B82F6' },
    { id: 3, name: 'Shopping', color: '#F59E0B' },
    { id: 4, name: 'Education', color: '#10B981' },
    { id: 5, name: 'Healthcare', color: '#8B5CF6' },
    { id: 6, name: 'Entertainment', color: '#EC4899' },
    { id: 7, name: 'Bills', color: '#6B7280' },
    { id: 8, name: 'Others', color: '#9CA3AF' }
  ],
  expenses: [
    { id: 1, user_id: 1, category_id: 1, amount: 15.50, expense_date: new Date().toISOString().split('T')[0], description: 'Lunch at Subway', created_at: new Date() },
    { id: 2, user_id: 1, category_id: 2, amount: 8.00, expense_date: new Date().toISOString().split('T')[0], description: 'Uber ride to office', created_at: new Date() },
    { id: 3, user_id: 1, category_id: 3, amount: 120.00, expense_date: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split('T')[0], description: 'New Office Shoes', created_at: new Date(Date.now() - 24 * 60 * 60 * 1000) },
    { id: 4, user_id: 1, category_id: 7, amount: 75.00, expense_date: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split('T')[0], description: 'Internet Monthly Bill', created_at: new Date(Date.now() - 24 * 60 * 60 * 1000) },
    { id: 5, user_id: 1, category_id: 1, amount: 45.30, expense_date: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], description: 'Grocery shopping at Walmart', created_at: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000) },
    { id: 6, user_id: 1, category_id: 5, amount: 30.00, expense_date: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], description: 'Pharmacy - Cold Medicine', created_at: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000) },
    { id: 7, user_id: 1, category_id: 4, amount: 350.00, expense_date: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], description: 'Online Course - JavaScript Cert', created_at: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000) },
    { id: 8, user_id: 1, category_id: 6, amount: 25.00, expense_date: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], description: 'Movie Ticket & Snacks', created_at: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000) }
  ],
  settings: [
    { id: 1, user_id: 1, reminder_enabled: 1, reminder_interval_hours: 1, alarm_sound: 'digital_watch', currency: 'USD', updated_at: new Date() }
  ],
  reports: []
};

// Initialize the Database Connection Pool
async function initialize() {
  const forceMock = process.env.USE_MOCK_DB === 'true';
  
  if (forceMock) {
    isMock = true;
    logger.warn('Mock Mode is explicitly enabled via .env. Using In-Memory Database.');
    return;
  }

  try {
    const oracledb = require('oracledb');
    // Enable modern Thin mode (standard since oracledb v6.0)
    oracledb.initOracleClient(); // safe to run, uses thin mode if no instant client config is passed
    
    connectionPool = await oracledb.createPool({
      user: process.env.DB_USER || 'system',
      password: process.env.DB_PASSWORD || 'oracle',
      connectString: process.env.DB_CONNECT_STRING || 'localhost:1521/FREE',
      poolMin: 2,
      poolMax: 10,
      poolIncrement: 1,
      poolTimeout: 60
    });
    
    logger.success('Oracle Database connection pool initialized successfully.');
  } catch (err) {
    logger.error('Failed to initialize Oracle Database connection pool. Falling back to Mock DB.', err.message);
    isMock = true;
  }
}

// Unified Execute Helper for Real Oracle DB Queries
async function execute(sql, binds = [], options = {}) {
  if (isMock) {
    throw new Error('Database is running in Mock Mode. Execute queries should be handled via the mock database layer.');
  }

  let connection;
  try {
    const oracledb = require('oracledb');
    connection = await connectionPool.getConnection();
    
    logger.db(sql, binds);
    
    const result = await connection.execute(sql, binds, {
      outFormat: oracledb.OUT_FORMAT_OBJECT,
      autoCommit: true,
      ...options
    });
    
    return result;
  } catch (err) {
    logger.error('Oracle database execution failed:', err.message);
    throw err;
  } finally {
    if (connection) {
      try {
        await connection.close();
      } catch (err) {
        logger.error('Failed to close Oracle connection:', err.message);
      }
    }
  }
}

module.exports = {
  initialize,
  execute,
  get isMock() { return isMock; },
  set isMock(val) { isMock = val; }, // Allow switching dynamically in tests
  mockDb
};
