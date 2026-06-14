// Native HTTP Router Module (Zero-Framework)

const url = require('url');
const logger = require('../utils/logger');

const routes = {
  GET: [],
  POST: [],
  PUT: [],
  DELETE: []
};

// Set CORS headers for cross-origin requests (e.g. from Apache Tomcat on port 8080)
function setCorsHeaders(req, res) {
  const origin = req.headers.origin || '*';
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Cookie');
}

// Convert route expression (e.g. /api/expenses/:id) to regular expression
function addRoute(method, path, handler) {
  if (!routes[method]) {
    routes[method] = [];
  }
  
  const paramNames = [];
  const regexPath = path.replace(/:([a-zA-Z0-9_]+)/g, (match, name) => {
    paramNames.push(name);
    return '([^/]+)';
  });
  
  const regex = new RegExp(`^${regexPath}$`);
  routes[method].push({ regex, paramNames, handler });
  
  logger.info(`Registered Route: ${method} ${path}`);
}

// Read and parse JSON request body from streams
function parseJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
    });
    
    req.on('end', () => {
      if (!body) {
        return resolve({});
      }
      try {
        resolve(JSON.parse(body));
      } catch (err) {
        reject(new Error('Invalid JSON format'));
      }
    });
    
    req.on('error', err => {
      reject(err);
    });
  });
}

// Main Dispatcher: Matches requested path to routing table
async function dispatch(req, res) {
  setCorsHeaders(req, res);
  
  // Handle CORS Pre-flight options request
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;
  const method = req.method;
  
  const methodRoutes = routes[method] || [];
  let matchedRoute = null;
  let params = {};
  
  for (const route of methodRoutes) {
    const match = pathname.match(route.regex);
    if (match) {
      matchedRoute = route;
      // Map parameter values to names
      route.paramNames.forEach((name, index) => {
        params[name] = decodeURIComponent(match[index + 1]);
      });
      break;
    }
  }
  
  if (matchedRoute) {
    req.params = params;
    req.query = parsedUrl.query;
    
    // Parse request body if it is a write command
    if (method === 'POST' || method === 'PUT') {
      try {
        req.body = await parseJsonBody(req);
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Malformed JSON payload' }));
        return;
      }
    }
    
    // Execute matching handler
    try {
      await matchedRoute.handler(req, res);
    } catch (err) {
      logger.error(`Error in route ${method} ${pathname}:`, err);
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Internal Server Error', details: err.message }));
    }
  } else {
    // If not found, return 404. Let server.js handle fallback (e.g. static files)
    return false;
  }
  
  return true;
}

module.exports = {
  get: (path, handler) => addRoute('GET', path, handler),
  post: (path, handler) => addRoute('POST', path, handler),
  put: (path, handler) => addRoute('PUT', path, handler),
  delete: (path, handler) => addRoute('DELETE', path, handler),
  dispatch
};
