// Authentication Form Controller (Login / Register)

document.addEventListener('DOMContentLoaded', () => {
  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');
  
  const errorAlert = document.getElementById('errorAlert');
  const successAlert = document.getElementById('successAlert');
  
  const submitBtn = document.getElementById('submitBtn');

  // Helper to show error messages
  function showError(msg) {
    if (successAlert) successAlert.style.display = 'none';
    if (errorAlert) {
      errorAlert.textContent = msg;
      errorAlert.style.display = 'block';
    }
  }

  // Helper to show success messages
  function showSuccess(msg) {
    if (errorAlert) errorAlert.style.display = 'none';
    if (successAlert) {
      successAlert.textContent = msg;
      successAlert.style.display = 'block';
    }
  }

  // Handle Login Form Submission
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const email = document.getElementById('email').value.trim();
      const password = document.getElementById('password').value;
      
      if (!email || !password) {
        showError('Please fill out all fields.');
        return;
      }

      // Disable button during loading
      submitBtn.disabled = true;
      submitBtn.querySelector('span').textContent = 'Authenticating...';

      try {
        const result = await API_CLIENT.post('/api/auth/login', { email, password });
        if (result) {
          showSuccess('Login successful! Redirecting...');
          localStorage.setItem('user', JSON.stringify(result.user));
          setTimeout(() => {
            window.location.href = '/index.html';
          }, 800);
        }
      } catch (err) {
        showError(err.message || 'Failed to authenticate. Check server connection.');
        submitBtn.disabled = false;
        submitBtn.querySelector('span').textContent = 'Login';
      }
    });
  }

  // Handle Registration Form Submission
  if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const username = document.getElementById('username').value.trim();
      const email = document.getElementById('email').value.trim();
      const password = document.getElementById('password').value;
      const confirmPassword = document.getElementById('confirmPassword').value;
      
      // Validation
      if (!username || !email || !password || !confirmPassword) {
        showError('All fields are required.');
        return;
      }
      
      if (password.length < 6) {
        showError('Password must be at least 6 characters long.');
        return;
      }
      
      if (password !== confirmPassword) {
        showError('Passwords do not match.');
        return;
      }

      submitBtn.disabled = true;
      submitBtn.querySelector('span').textContent = 'Creating Account...';

      try {
        const result = await API_CLIENT.post('/api/auth/register', { username, email, password });
        if (result) {
          showSuccess('Account created successfully! Redirecting to login page...');
          setTimeout(() => {
            window.location.href = '/login.html';
          }, 2000);
        }
      } catch (err) {
        showError(err.message || 'Registration failed. Try again.');
        submitBtn.disabled = false;
        submitBtn.querySelector('span').textContent = 'Register';
      }
    });
  }
});
