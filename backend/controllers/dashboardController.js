// Dashboard Controller (Zero-Framework)

const expenseModel = require('../models/expenseModel');
const categoryModel = require('../models/categoryModel');
const auth = require('../utils/auth');
const logger = require('../utils/logger');

// GET /api/dashboard/summary
async function getSummary(req, res) {
  const session = auth.requireAuth(req, res);
  if (!session) return;
  
  try {
    // Retrieve all expenses sorted by date descending
    const expenses = await expenseModel.findAll(session.userId, { sortBy: 'date', sortOrder: 'desc' });
    const categories = await categoryModel.getAllCategories();
    
    // Base helper dates in local timezone
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    
    // Start of the current week (Sunday)
    const currentDay = now.getDay(); // 0 is Sunday, 1 is Monday...
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - currentDay);
    startOfWeek.setHours(0, 0, 0, 0);
    const startOfWeekStr = startOfWeek.toISOString().split('T')[0];
    
    // Start of current month
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfMonthStr = startOfMonth.toISOString().split('T')[0];
    
    // Compute summary cards metrics
    let totalExpenses = 0;
    let todayExpenses = 0;
    let weeklyExpenses = 0;
    let monthlyExpenses = 0;
    
    expenses.forEach(e => {
      const amt = parseFloat(e.amount);
      totalExpenses += amt;
      
      const expDateStr = e.expense_date; // YYYY-MM-DD format
      
      if (expDateStr === todayStr) {
        todayExpenses += amt;
      }
      
      if (expDateStr >= startOfWeekStr && expDateStr <= todayStr) {
        weeklyExpenses += amt;
      }
      
      if (expDateStr >= startOfMonthStr && expDateStr <= todayStr) {
        monthlyExpenses += amt;
      }
    });
    
    // Recent expenses (latest 5 transactions)
    const recentExpenses = expenses.slice(0, 5);
    
    // Category-wise distribution
    const categoryTotals = {};
    categories.forEach(c => {
      categoryTotals[c.id] = {
        id: c.id,
        name: c.name,
        color: c.color,
        amount: 0,
        count: 0,
        percentage: 0
      };
    });
    
    expenses.forEach(e => {
      const catId = e.category_id;
      const amt = parseFloat(e.amount);
      if (categoryTotals[catId]) {
        categoryTotals[catId].amount += amt;
        categoryTotals[catId].count += 1;
      } else {
        // Fallback for untracked categories
        if (!categoryTotals[999]) {
          categoryTotals[999] = { id: 999, name: 'Others', color: '#9CA3AF', amount: 0, count: 0, percentage: 0 };
        }
        categoryTotals[999].amount += amt;
        categoryTotals[999].count += 1;
      }
    });
    
    // Calculate category percentages
    const categoryDistribution = Object.values(categoryTotals)
      .filter(item => item.amount > 0)
      .map(item => {
        item.percentage = totalExpenses > 0 ? parseFloat(((item.amount / totalExpenses) * 100).toFixed(1)) : 0;
        item.amount = parseFloat(item.amount.toFixed(2));
        return item;
      })
      .sort((a, b) => b.amount - a.amount);
      
    // 6-Month Monthly Trend (e.g. ['Jan 2026', 'Feb 2026', ...])
    const trendList = [];
    for (let i = 5; i >= 0; i--) {
      const targetDate = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const label = targetDate.toLocaleString('default', { month: 'short', year: 'numeric' });
      const year = targetDate.getFullYear();
      const month = String(targetDate.getMonth() + 1).padStart(2, '0');
      const yearMonthPrefix = `${year}-${month}`; // "YYYY-MM"
      
      trendList.push({
        label,
        yearMonthPrefix,
        amount: 0
      });
    }
    
    expenses.forEach(e => {
      const expDateStr = e.expense_date; // YYYY-MM-DD
      const expYearMonth = expDateStr.substring(0, 7); // YYYY-MM
      
      const trendMonth = trendList.find(t => t.yearMonthPrefix === expYearMonth);
      if (trendMonth) {
        trendMonth.amount += parseFloat(e.amount);
      }
    });
    
    const monthlyTrend = trendList.map(t => ({
      label: t.label,
      amount: parseFloat(t.amount.toFixed(2))
    }));
    
    // Spending statistics highlights
    const stats = {
      highestExpense: expenses.length > 0 ? Math.max(...expenses.map(e => e.amount)) : 0,
      averageExpense: expenses.length > 0 ? parseFloat((totalExpenses / expenses.length).toFixed(2)) : 0,
      transactionCount: expenses.length
    };
    
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      cards: {
        total: parseFloat(totalExpenses.toFixed(2)),
        today: parseFloat(todayExpenses.toFixed(2)),
        weekly: parseFloat(weeklyExpenses.toFixed(2)),
        monthly: parseFloat(monthlyExpenses.toFixed(2))
      },
      recentExpenses,
      categoryDistribution,
      monthlyTrend,
      stats
    }));
    
  } catch (err) {
    logger.error('Error compiling dashboard summary:', err.message);
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Server error compiling dashboard' }));
  }
}

module.exports = {
  getSummary
};
