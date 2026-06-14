// Category Model (Oracle Database & Mock Store Dual-Path)

const db = require('../config/db');

// List all categories
async function getAllCategories() {
  if (db.isMock) {
    return db.mockDb.categories;
  }
  
  const sql = `SELECT id, name, color FROM CATEGORIES ORDER BY id`;
  const result = await db.execute(sql);
  
  return result.rows.map(row => ({
    id: row.ID,
    name: row.NAME,
    color: row.COLOR
  }));
}

// Find category by ID
async function findById(id) {
  if (db.isMock) {
    const category = db.mockDb.categories.find(c => c.id === parseInt(id));
    return category || null;
  }
  
  const sql = `SELECT id, name, color FROM CATEGORIES WHERE id = :id`;
  const result = await db.execute(sql, [id]);
  
  if (result.rows && result.rows.length > 0) {
    const row = result.rows[0];
    return {
      id: row.ID,
      name: row.NAME,
      color: row.COLOR
    };
  }
  return null;
}

module.exports = {
  getAllCategories,
  findById
};
