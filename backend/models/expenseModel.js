// Expense Model (Oracle Database & Mock Store Dual-Path)

const db = require('../config/db');
const logger = require('../utils/logger');

// Find a single expense by ID and User ID
async function findById(id, userId) {
  if (db.isMock) {
    const expense = db.mockDb.expenses.find(
      e => e.id === parseInt(id) && e.user_id === parseInt(userId)
    );
    if (!expense) return null;
    
    const cat = db.mockDb.categories.find(c => c.id === expense.category_id);
    return {
      ...expense,
      category_name: cat ? cat.name : 'Others',
      category_color: cat ? cat.color : '#9CA3AF'
    };
  }
  
  const sql = `
    SELECT e.id, e.user_id, e.category_id, e.amount, e.expense_date, e.description, e.created_at,
           c.name as category_name, c.color as category_color
    FROM EXPENSES e
    JOIN CATEGORIES c ON e.category_id = c.id
    WHERE e.id = :id AND e.user_id = :user_id
  `;
  const result = await db.execute(sql, [id, userId]);
  
  if (result.rows && result.rows.length > 0) {
    const row = result.rows[0];
    return {
      id: row.ID,
      user_id: row.USER_ID,
      category_id: row.CATEGORY_ID,
      amount: row.AMOUNT,
      expense_date: row.EXPENSE_DATE,
      description: row.DESCRIPTION,
      created_at: row.CREATED_AT,
      category_name: row.CATEGORY_NAME,
      category_color: row.CATEGORY_COLOR
    };
  }
  return null;
}

// Find all expenses for a user with dynamic filtering and sorting
async function findAll(userId, filters = {}) {
  if (db.isMock) {
    let results = db.mockDb.expenses.filter(e => e.user_id === parseInt(userId));
    
    // 1. Text Search Filter
    if (filters.search) {
      const q = filters.search.toLowerCase().trim();
      results = results.filter(e => e.description && e.description.toLowerCase().includes(q));
    }
    
    // 2. Category Filter
    if (filters.category) {
      results = results.filter(e => e.category_id === parseInt(filters.category));
    }
    
    // 3. Date Range Filter
    if (filters.startDate) {
      results = results.filter(e => e.expense_date >= filters.startDate);
    }
    if (filters.endDate) {
      results = results.filter(e => e.expense_date <= filters.endDate);
    }
    
    // Join Categories
    results = results.map(e => {
      const cat = db.mockDb.categories.find(c => c.id === e.category_id);
      return {
        id: e.id,
        user_id: e.user_id,
        category_id: e.category_id,
        amount: e.amount,
        expense_date: e.expense_date,
        description: e.description,
        created_at: e.created_at,
        category_name: cat ? cat.name : 'Others',
        category_color: cat ? cat.color : '#9CA3AF'
      };
    });
    
    // 4. Sort results
    const sortField = filters.sortBy === 'amount' ? 'amount' : 'expense_date';
    const order = filters.sortOrder === 'asc' ? 1 : -1;
    
    results.sort((a, b) => {
      let valA = a[sortField];
      let valB = b[sortField];
      
      // Date comparison handles strings correctly
      if (valA < valB) return -1 * order;
      if (valA > valB) return 1 * order;
      return 0;
    });
    
    return results;
  }
  
  // Oracle database pathway
  let sql = `
    SELECT e.id, e.user_id, e.category_id, e.amount, e.expense_date, e.description, e.created_at,
           c.name as category_name, c.color as category_color
    FROM EXPENSES e
    JOIN CATEGORIES c ON e.category_id = c.id
    WHERE e.user_id = :user_id
  `;
  
  const binds = { user_id: userId };
  
  // Dynamic SQL construction with Binds to prevent SQL injection
  if (filters.search) {
    sql += ` AND LOWER(e.description) LIKE :search`;
    binds.search = `%${filters.search.toLowerCase()}%`;
  }
  
  if (filters.category) {
    sql += ` AND e.category_id = :category_id`;
    binds.category_id = parseInt(filters.category);
  }
  
  if (filters.startDate) {
    sql += ` AND e.expense_date >= TO_DATE(:start_date, 'YYYY-MM-DD')`;
    binds.start_date = filters.startDate;
  }
  
  if (filters.endDate) {
    sql += ` AND e.expense_date <= TO_DATE(:end_date, 'YYYY-MM-DD')`;
    binds.end_date = filters.endDate;
  }
  
  // Order validation (strict whitelist matching)
  const allowedSortFields = {
    date: 'e.expense_date',
    amount: 'e.amount'
  };
  const sortColumn = allowedSortFields[filters.sortBy] || 'e.expense_date';
  const sortDirection = filters.sortOrder === 'asc' ? 'ASC' : 'DESC';
  
  sql += ` ORDER BY ${sortColumn} ${sortDirection}, e.id DESC`;
  
  const result = await db.execute(sql, binds);
  
  return result.rows.map(row => ({
    id: row.ID,
    user_id: row.USER_ID,
    category_id: row.CATEGORY_ID,
    amount: row.AMOUNT,
    expense_date: row.EXPENSE_DATE instanceof Date 
      ? row.EXPENSE_DATE.toISOString().split('T')[0] 
      : row.EXPENSE_DATE,
    description: row.DESCRIPTION,
    created_at: row.CREATED_AT,
    category_name: row.CATEGORY_NAME,
    category_color: row.CATEGORY_COLOR
  }));
}

// Create expense
async function create(userId, { categoryId, amount, expenseDate, description }) {
  if (db.isMock) {
    const newId = db.mockDb.expenses.length > 0 
      ? Math.max(...db.mockDb.expenses.map(e => e.id)) + 1 
      : 1;
      
    const newExpense = {
      id: newId,
      user_id: parseInt(userId),
      category_id: parseInt(categoryId),
      amount: parseFloat(amount),
      expense_date: expenseDate, // YYYY-MM-DD string
      description: description || '',
      created_at: new Date()
    };
    
    db.mockDb.expenses.push(newExpense);
    return newExpense;
  }
  
  const oracledb = require('oracledb');
  const sql = `
    INSERT INTO EXPENSES (user_id, category_id, amount, expense_date, description)
    VALUES (:user_id, :category_id, :amount, TO_DATE(:expense_date, 'YYYY-MM-DD'), :description)
    RETURNING id INTO :id
  `;
  
  const binds = {
    user_id: userId,
    category_id: parseInt(categoryId),
    amount: parseFloat(amount),
    expense_date: expenseDate,
    description: description || '',
    id: { type: oracledb.NUMBER, dir: oracledb.BIND_OUT }
  };
  
  const result = await db.execute(sql, binds);
  const newId = result.outBinds.id[0];
  
  return {
    id: newId,
    user_id: userId,
    category_id: categoryId,
    amount,
    expense_date: expenseDate,
    description
  };
}

// Update expense
async function update(id, userId, { categoryId, amount, expenseDate, description }) {
  if (db.isMock) {
    const idx = db.mockDb.expenses.findIndex(
      e => e.id === parseInt(id) && e.user_id === parseInt(userId)
    );
    if (idx === -1) return null;
    
    db.mockDb.expenses[idx] = {
      ...db.mockDb.expenses[idx],
      category_id: parseInt(categoryId),
      amount: parseFloat(amount),
      expense_date: expenseDate,
      description: description || ''
    };
    
    return db.mockDb.expenses[idx];
  }
  
  const sql = `
    UPDATE EXPENSES
    SET category_id = :category_id,
        amount = :amount,
        expense_date = TO_DATE(:expense_date, 'YYYY-MM-DD'),
        description = :description
    WHERE id = :id AND user_id = :user_id
  `;
  
  const binds = {
    category_id: parseInt(categoryId),
    amount: parseFloat(amount),
    expense_date: expenseDate,
    description: description || '',
    id: parseInt(id),
    user_id: parseInt(userId)
  };
  
  const result = await db.execute(sql, binds);
  if (result.rowsAffected && result.rowsAffected > 0) {
    return { id, categoryId, amount, expenseDate, description };
  }
  return null;
}

// Delete expense
async function remove(id, userId) {
  if (db.isMock) {
    const idx = db.mockDb.expenses.findIndex(
      e => e.id === parseInt(id) && e.user_id === parseInt(userId)
    );
    if (idx === -1) return false;
    
    db.mockDb.expenses.splice(idx, 1);
    return true;
  }
  
  const sql = `DELETE FROM EXPENSES WHERE id = :id AND user_id = :user_id`;
  const result = await db.execute(sql, [id, userId]);
  
  return result.rowsAffected && result.rowsAffected > 0;
}

module.exports = {
  findById,
  findAll,
  create,
  update,
  remove
};
