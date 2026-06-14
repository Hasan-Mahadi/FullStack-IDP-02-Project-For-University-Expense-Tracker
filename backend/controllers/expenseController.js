// Expense Controller (Zero-Framework)

const expenseModel = require('../models/expenseModel');
const categoryModel = require('../models/categoryModel');
const auth = require('../utils/auth');
const logger = require('../utils/logger');

// GET /api/expenses
async function getExpenses(req, res) {
  const session = auth.requireAuth(req, res);
  if (!session) return; // Unauthorized response already sent
  
  const filters = {
    search: req.query.search || '',
    category: req.query.category || '',
    startDate: req.query.startDate || '',
    endDate: req.query.endDate || '',
    sortBy: req.query.sortBy || 'date',
    sortOrder: req.query.sortOrder || 'desc'
  };
  
  try {
    const expenses = await expenseModel.findAll(session.userId, filters);
    const categories = await categoryModel.getAllCategories();
    
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ expenses, categories }));
  } catch (err) {
    logger.error('Error fetching expenses:', err.message);
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Server error fetching expenses' }));
  }
}

// POST /api/expenses
async function addExpense(req, res) {
  const session = auth.requireAuth(req, res);
  if (!session) return;
  
  const { categoryId, amount, expenseDate, description } = req.body;
  
  // Validation
  if (!categoryId || amount === undefined || !expenseDate) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Category, amount, and date are required' }));
    return;
  }
  
  const numericAmount = parseFloat(amount);
  if (isNaN(numericAmount) || numericAmount <= 0) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Amount must be a positive number' }));
    return;
  }
  
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (!dateRegex.test(expenseDate)) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Date must be in YYYY-MM-DD format' }));
    return;
  }
  
  try {
    const categoryExists = await categoryModel.findById(categoryId);
    if (!categoryExists) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Selected category does not exist' }));
      return;
    }
    
    const newExpense = await expenseModel.create(session.userId, {
      categoryId,
      amount: numericAmount,
      expenseDate,
      description: description || ''
    });
    
    logger.success(`Expense created: $${numericAmount} for User ${session.userId}`);
    res.writeHead(201, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ message: 'Expense added successfully', expense: newExpense }));
  } catch (err) {
    logger.error('Error creating expense:', err.message);
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Server error creating expense' }));
  }
}

// PUT /api/expenses/:id
async function updateExpense(req, res) {
  const session = auth.requireAuth(req, res);
  if (!session) return;
  
  const expenseId = req.params.id;
  const { categoryId, amount, expenseDate, description } = req.body;
  
  // Validation
  if (!expenseId || !categoryId || amount === undefined || !expenseDate) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'All fields are required for update' }));
    return;
  }
  
  const numericAmount = parseFloat(amount);
  if (isNaN(numericAmount) || numericAmount <= 0) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Amount must be a positive number' }));
    return;
  }
  
  try {
    const categoryExists = await categoryModel.findById(categoryId);
    if (!categoryExists) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Selected category does not exist' }));
      return;
    }
    
    const updated = await expenseModel.update(expenseId, session.userId, {
      categoryId,
      amount: numericAmount,
      expenseDate,
      description: description || ''
    });
    
    if (!updated) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Expense not found or unauthorized' }));
      return;
    }
    
    logger.success(`Expense updated ID ${expenseId} for User ${session.userId}`);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ message: 'Expense updated successfully', expense: updated }));
  } catch (err) {
    logger.error('Error updating expense:', err.message);
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Server error updating expense' }));
  }
}

// DELETE /api/expenses/:id
async function deleteExpense(req, res) {
  const session = auth.requireAuth(req, res);
  if (!session) return;
  
  const expenseId = req.params.id;
  if (!expenseId) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Expense ID is required' }));
    return;
  }
  
  try {
    const deleted = await expenseModel.remove(expenseId, session.userId);
    if (!deleted) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Expense not found or unauthorized' }));
      return;
    }
    
    logger.success(`Expense deleted ID ${expenseId} for User ${session.userId}`);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ message: 'Expense deleted successfully' }));
  } catch (err) {
    logger.error('Error deleting expense:', err.message);
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Server error deleting expense' }));
  }
}

module.exports = {
  getExpenses,
  addExpense,
  updateExpense,
  deleteExpense
};
