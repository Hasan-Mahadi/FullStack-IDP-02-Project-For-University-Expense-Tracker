// Report Model (Oracle Database & Mock Store Dual-Path)

const db = require('../config/db');
const logger = require('../utils/logger');

// Log report generation audit
async function logReport(userId, reportType) {
  if (db.isMock) {
    const newId = db.mockDb.reports.length > 0 
      ? Math.max(...db.mockDb.reports.map(r => r.id)) + 1 
      : 1;
      
    const auditRecord = {
      id: newId,
      user_id: parseInt(userId),
      report_type: reportType,
      generated_at: new Date()
    };
    
    db.mockDb.reports.push(auditRecord);
    return auditRecord;
  }
  
  const sql = `
    INSERT INTO REPORTS (user_id, report_type)
    VALUES (:user_id, :report_type)
  `;
  
  await db.execute(sql, [userId, reportType]);
  return { userId, reportType, generatedAt: new Date() };
}

module.exports = {
  logReport
};
