// Report Controller (Zero-Framework)

const expenseModel = require('../models/expenseModel');
const reportModel = require('../models/reportModel');
const auth = require('../utils/auth');
const logger = require('../utils/logger');

// Escape CSV cells to handle commas, double quotes, and newlines
function escapeCSVCell(val) {
  if (val === null || val === undefined) return '';
  let str = String(val);
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    str = '"' + str.replace(/"/g, '""') + '"';
  }
  return str;
}

// GET /api/reports/csv
async function getCsvReport(req, res) {
  const session = auth.requireAuth(req, res);
  if (!session) return;
  
  try {
    // 1. Log report audit
    await reportModel.logReport(session.userId, 'CSV');
    
    // 2. Fetch expenses (all-time, sorted newest to oldest)
    const expenses = await expenseModel.findAll(session.userId, { sortBy: 'date', sortOrder: 'desc' });
    
    // 3. Compile CSV structure
    const headers = ['ID', 'Category', 'Amount', 'Expense Date', 'Description'];
    const csvContent = [];
    csvContent.push(headers.join(','));
    
    expenses.forEach(e => {
      const row = [
        e.id,
        e.category_name,
        e.amount.toFixed(2),
        e.expense_date,
        e.description
      ];
      csvContent.push(row.map(escapeCSVCell).join(','));
    });
    
    const csvText = csvContent.join('\r\n'); // Windows carriage return standard
    
    // 4. Send attachment header to prompt browser download
    res.writeHead(200, {
      'Content-Type': 'text/csv',
      'Content-Disposition': 'attachment; filename="expense_report.csv"',
      'Content-Length': Buffer.byteLength(csvText)
    });
    
    res.end(csvText);
    logger.success(`CSV Report generated and downloaded for User ${session.userId} (${expenses.length} records)`);
  } catch (err) {
    logger.error('Error generating CSV report:', err.message);
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Server error generating CSV report' }));
  }
}

// GET /api/reports/pdf
async function getPdfReport(req, res) {
  const session = auth.requireAuth(req, res);
  if (!session) return;
  
  try {
    // 1. Log report audit
    await reportModel.logReport(session.userId, 'PDF');
    
    // 2. Fetch expenses
    const expenses = await expenseModel.findAll(session.userId, { sortBy: 'date', sortOrder: 'desc' });
    
    // Calculate summaries
    let total = 0;
    expenses.forEach(e => { total += parseFloat(e.amount); });
    
    logger.success(`PDF Report compilation requested for User ${session.userId}. Sending JSON payload.`);
    
    // 3. Return structural JSON. The frontend will consume this and draw a styled PDF with jsPDF.
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      meta: {
        username: session.username,
        email: session.email,
        generatedAt: new Date().toISOString(),
        recordCount: expenses.length,
        totalAmount: parseFloat(total.toFixed(2))
      },
      expenses
    }));
  } catch (err) {
    logger.error('Error logging PDF report request:', err.message);
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Server error preparing PDF report data' }));
  }
}

module.exports = {
  getCsvReport,
  getPdfReport
};
