// Central API Communication Module
// Autodetects environment and sets up cross-origin headers if hosted on Apache Tomcat

const API_CLIENT = (() => {
  // If the frontend is served from Tomcat (e.g., port 8080), it must point to the Node backend (port 3000)
  // Otherwise, if served from Node (port 3000), it uses relative URLs
  const isTomcat = window.location.port !== '3000' && window.location.port !== '';
  const BASE_URL = isTomcat ? 'http://localhost:3000' : '';

  loggerInfo(`API Client initialized. Origin: ${window.location.origin} -> Target Node Port: ${isTomcat ? '3000 (CORS)' : '3000 (Local)'}`);

  // Base helper loggers to show in browser console
  function loggerInfo(msg) {
    console.log(`%c[API INFO] ${msg}`, 'color: #3b82f6; font-weight: bold;');
  }

  function loggerError(msg, err) {
    console.error(`%c[API ERROR] ${msg}`, 'color: #ef4444; font-weight: bold;', err);
  }

  // Base request wrapper
  async function request(endpoint, options = {}) {
    const url = `${BASE_URL}${endpoint}`;
    
    // Set up standard configurations for secure cookie sharing
    const defaults = {
      credentials: 'include', // Crucial for session cookies to be shared across Tomcat and Node
      headers: {
        'Content-Type': 'application/json'
      }
    };

    // Merge headers safely
    const mergedHeaders = { ...defaults.headers, ...options.headers };
    const mergedOptions = { ...defaults, ...options, headers: mergedHeaders };

    // Format body if it is an object
    if (mergedOptions.body && typeof mergedOptions.body === 'object') {
      mergedOptions.body = JSON.stringify(mergedOptions.body);
    }

    try {
      const response = await fetch(url, mergedOptions);
      
      // If unauthorized, redirect to login page (unless already on auth pages)
      if (response.status === 401 && !window.location.pathname.includes('login.html') && !window.location.pathname.includes('register.html')) {
        loggerInfo('Session expired or unauthorized. Redirecting to login.html');
        window.location.href = '/login.html';
        return null;
      }

      // Check if the response type is a downloadable attachment (e.g. CSV file)
      const contentType = response.headers.get('Content-Type');
      if (contentType && contentType.includes('text/csv')) {
        return response; // Return raw response stream for CSV download
      }

      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || `HTTP error! Status: ${response.status}`);
      }
      
      return data;
    } catch (err) {
      loggerError(`Request failed for endpoint ${endpoint}:`, err);
      throw err;
    }
  }

  return {
    get: (endpoint, options) => request(endpoint, { ...options, method: 'GET' }),
    post: (endpoint, body, options) => request(endpoint, { ...options, method: 'POST', body }),
    put: (endpoint, body, options) => request(endpoint, { ...options, method: 'PUT', body }),
    delete: (endpoint, options) => request(endpoint, { ...options, method: 'DELETE' }),
    baseUrl: BASE_URL
  };
})();
