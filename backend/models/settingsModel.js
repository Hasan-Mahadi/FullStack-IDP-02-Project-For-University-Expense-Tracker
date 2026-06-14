// Settings Model (Oracle Database & Mock Store Dual-Path)

const db = require('../config/db');
const logger = require('../utils/logger');

// Find settings by User ID
async function findByUserId(userId) {
  if (db.isMock) {
    const userSettings = db.mockDb.settings.find(s => s.user_id === parseInt(userId));
    if (userSettings) return userSettings;
    
    // Return default settings if none found in mock database
    return {
      user_id: parseInt(userId),
      reminder_enabled: 0,
      reminder_interval_hours: 1,
      alarm_sound: 'digital_watch',
      currency: 'USD'
    };
  }
  
  const sql = `
    SELECT id, user_id, reminder_enabled, reminder_interval_hours, alarm_sound, currency, updated_at
    FROM SETTINGS
    WHERE user_id = :user_id
  `;
  const result = await db.execute(sql, [userId]);
  
  if (result.rows && result.rows.length > 0) {
    const row = result.rows[0];
    return {
      id: row.ID,
      user_id: row.USER_ID,
      reminder_enabled: row.REMINDER_ENABLED,
      reminder_interval_hours: row.REMINDER_INTERVAL_HOURS,
      alarm_sound: row.ALARM_SOUND,
      currency: row.CURRENCY,
      updated_at: row.UPDATED_AT
    };
  }
  
  // Return default settings if not in DB
  return {
    user_id: userId,
    reminder_enabled: 0,
    reminder_interval_hours: 1,
    alarm_sound: 'digital_watch',
    currency: 'USD'
  };
}

// Upsert User Settings (using Oracle MERGE statement)
async function upsert(userId, { reminderEnabled, reminderIntervalHours, alarmSound, currency }) {
  const isEnabled = reminderEnabled ? 1 : 0;
  const interval = parseInt(reminderIntervalHours) || 1;
  const sound = alarmSound || 'digital_watch';
  const curr = currency || 'USD';

  if (db.isMock) {
    const idx = db.mockDb.settings.findIndex(s => s.user_id === parseInt(userId));
    const updated = {
      user_id: parseInt(userId),
      reminder_enabled: isEnabled,
      reminder_interval_hours: interval,
      alarm_sound: sound,
      currency: curr,
      updated_at: new Date()
    };
    
    if (idx !== -1) {
      db.mockDb.settings[idx] = { ...db.mockDb.settings[idx], ...updated };
    } else {
      updated.id = db.mockDb.settings.length > 0 ? Math.max(...db.mockDb.settings.map(s => s.id)) + 1 : 1;
      db.mockDb.settings.push(updated);
    }
    
    return updated;
  }
  
  const sql = `
    MERGE INTO SETTINGS s
    USING (SELECT :user_id AS user_id FROM dual) d
    ON (s.user_id = d.user_id)
    WHEN MATCHED THEN
      UPDATE SET reminder_enabled = :reminder_enabled,
                 reminder_interval_hours = :reminder_interval_hours,
                 alarm_sound = :alarm_sound,
                 currency = :currency,
                 updated_at = CURRENT_TIMESTAMP
    WHEN NOT MATCHED THEN
      INSERT (user_id, reminder_enabled, reminder_interval_hours, alarm_sound, currency)
      VALUES (:user_id, :reminder_enabled, :reminder_interval_hours, :alarm_sound, :currency)
  `;
  
  const binds = {
    user_id: userId,
    reminder_enabled: isEnabled,
    reminder_interval_hours: interval,
    alarm_sound: sound,
    currency: curr
  };
  
  await db.execute(sql, binds);
  return { userId, reminderEnabled: isEnabled, reminderIntervalHours: interval, alarmSound: sound, currency: curr };
}

module.exports = {
  findByUserId,
  upsert
};
