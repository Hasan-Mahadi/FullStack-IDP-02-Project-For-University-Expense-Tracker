// Settings Controller (Zero-Framework)

const settingsModel = require('../models/settingsModel');
const auth = require('../utils/auth');
const logger = require('../utils/logger');

// GET /api/settings
async function getSettings(req, res) {
  const session = auth.requireAuth(req, res);
  if (!session) return;
  
  try {
    const settings = await settingsModel.findByUserId(session.userId);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(settings));
  } catch (err) {
    logger.error('Error fetching settings:', err.message);
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Server error fetching settings' }));
  }
}

// PUT /api/settings
async function updateSettings(req, res) {
  const session = auth.requireAuth(req, res);
  if (!session) return;
  
  const { reminderEnabled, reminderIntervalHours, alarmSound, currency } = req.body;
  
  // Validation
  const interval = parseInt(reminderIntervalHours);
  if (isNaN(interval) || interval <= 0) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Reminder interval must be a positive number of hours' }));
    return;
  }
  
  const allowedSounds = ['digital_watch', 'analog_bell', 'synthesizer_alarm'];
  const sound = allowedSounds.includes(alarmSound) ? alarmSound : 'digital_watch';
  
  const allowedCurrencies = ['USD', 'EUR', 'GBP', 'INR', 'JPY', 'CAD', 'AUD'];
  const curr = allowedCurrencies.includes(currency) ? currency : 'USD';
  
  try {
    const updated = await settingsModel.upsert(session.userId, {
      reminderEnabled: reminderEnabled ? 1 : 0,
      reminderIntervalHours: interval,
      alarmSound: sound,
      currency: curr
    });
    
    logger.success(`Settings updated for User ${session.userId}`);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ message: 'Settings saved successfully', settings: updated }));
  } catch (err) {
    logger.error('Error saving settings:', err.message);
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Server error saving settings' }));
  }
}

module.exports = {
  getSettings,
  updateSettings
};
