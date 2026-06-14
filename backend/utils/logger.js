// Console Logger Utility with ANSI Color Codes

const COLORS = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',
  fgRed: '\x1b[31m',
  fgGreen: '\x1b[32m',
  fgYellow: '\x1b[33m',
  fgBlue: '\x1b[34m',
  fgMagenta: '\x1b[35m',
  fgCyan: '\x1b[36m'
};

function getTimestamp() {
  return new Date().toISOString().replace('T', ' ').substring(0, 19);
}

const logger = {
  info: (message, ...args) => {
    console.log(`${COLORS.fgBlue}[INFO] [${getTimestamp()}] ${message}${COLORS.reset}`, ...args);
  },
  success: (message, ...args) => {
    console.log(`${COLORS.fgGreen}[SUCCESS] [${getTimestamp()}] ${message}${COLORS.reset}`, ...args);
  },
  warn: (message, ...args) => {
    console.warn(`${COLORS.fgYellow}[WARN] [${getTimestamp()}] ${message}${COLORS.reset}`, ...args);
  },
  error: (message, ...args) => {
    console.error(`${COLORS.fgRed}[ERROR] [${getTimestamp()}] ${message}${COLORS.reset}`, ...args);
  },
  http: (method, url, statusCode, durationMs) => {
    let color = COLORS.fgGreen;
    if (statusCode >= 400 && statusCode < 500) color = COLORS.fgYellow;
    if (statusCode >= 500) color = COLORS.fgRed;
    console.log(
      `${COLORS.bright}${COLORS.fgMagenta}[HTTP]${COLORS.reset} ${method} ${url} -> ${color}${statusCode}${COLORS.reset} (${durationMs}ms)`
    );
  },
  db: (query, binds = []) => {
    console.log(
      `${COLORS.dim}[DB] Executing: ${query.replace(/\s+/g, ' ')} | Binds: ${JSON.stringify(binds)}${COLORS.reset}`
    );
  }
};

module.exports = logger;
