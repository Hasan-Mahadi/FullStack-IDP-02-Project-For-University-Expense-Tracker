// Main Application UI Orchestrator & State Manager

document.addEventListener('DOMContentLoaded', () => {
  // --- APPLICATION STATE ---
  let state = {
    expenses: [],
    categories: [],
    settings: {
      reminder_enabled: 0,
      reminder_interval_hours: 1,
      alarm_sound: 'digital_watch',
      currency: 'USD'
    },
    user: JSON.parse(localStorage.getItem('user')) || { username: 'Guest', email: 'guest@example.com' },
    activeTab: 'dashboard'
  };

  // Chart instances holders (to destroy/recreate on data update)
  let trendChartInstance = null;
  let shareChartInstance = null;

  // Search debounce timer
  let searchDebounceTimeout = null;

  // Currency symbols mapping
  const CURRENCY_SYMBOLS = {
    USD: '$',
    EUR: '€',
    GBP: '£',
    INR: '₹',
    JPY: '¥',
    CAD: 'C$',
    AUD: 'A$'
  };

  // --- HTML ELEMENT REFERENCES ---
  const tabLinks = document.querySelectorAll('.nav-item[data-tab]');
  const sections = document.querySelectorAll('.content-section');
  const pageTitle = document.getElementById('pageTitle');
  
  // Profile Info elements
  const profileName = document.getElementById('profileName');
  const profileEmail = document.getElementById('profileEmail');
  const userAvatar = document.getElementById('userAvatar');
  const logoutBtn = document.getElementById('logoutBtn');
  
  // Currency symbols elements
  const currSymbolElements = document.querySelectorAll('.curr-symbol');

  // Modals overlays
  const addModal = document.getElementById('addExpenseModal');
  const editModal = document.getElementById('editExpenseModal');
  const openAddModalBtn = document.getElementById('openAddModalBtn');
  const closeModalBtns = document.querySelectorAll('.closeModal');

  // Forms
  const addExpenseForm = document.getElementById('addExpenseForm');
  const editExpenseForm = document.getElementById('editExpenseForm');

  // Sidebar mobile toggle
  const menuToggle = document.getElementById('menuToggle');
  const sidebar = document.getElementById('sidebar');

  // --- INITIALIZATION ---
  function init() {
    // 1. Populate sidebar user profile
    if (state.user) {
      profileName.textContent = state.user.username;
      profileEmail.textContent = state.user.email;
      userAvatar.textContent = state.user.username.charAt(0).toUpperCase();
    }

    // 2. Setup Event Listeners
    setupTabSwitching();
    setupModals();
    setupExpenseFilters();
    setupSettingsHandlers();
    setupReportsHandlers();
    
    // Mobile navigation drawer toggle
    if (menuToggle) {
      menuToggle.addEventListener('click', () => {
        sidebar.classList.toggle('active');
      });
    }

    // Logout button click
    if (logoutBtn) {
      logoutBtn.addEventListener('click', handleLogout);
    }

    // 3. Load base configurations & data
    loadInitialConfigurations();
  }

  // Fetch configs (Categories & Settings) then load dashboard
  async function loadInitialConfigurations() {
    try {
      // Fetch initial settings
      const settingsData = await API_CLIENT.get('/api/settings');
      if (settingsData) {
        state.settings = settingsData;
        applySettingsUI();
      }

      // Fetch categories list
      const expensesData = await API_CLIENT.get('/api/expenses');
      if (expensesData) {
        state.categories = expensesData.categories;
        populateCategoryDropdowns(state.categories);
      }

      // Initial tab load
      refreshActiveTab();

    } catch (err) {
      console.error('Failed to load initial configurations:', err);
    }
  }

  // Apply settings to the frontend UI states
  function applySettingsUI() {
    // A. Apply Currency Symbols
    const symbol = CURRENCY_SYMBOLS[state.settings.currency] || '$';
    currSymbolElements.forEach(el => { el.textContent = symbol; });

    // B. Set Settings Form Fields
    const reminderToggle = document.getElementById('reminderToggle');
    const reminderInterval = document.getElementById('reminderInterval');
    const alarmSound = document.getElementById('alarmSound');
    const currencyConfig = document.getElementById('currencyConfig');

    if (reminderToggle) reminderToggle.checked = state.settings.reminder_enabled === 1;
    if (reminderInterval) reminderInterval.value = state.settings.reminder_interval_hours;
    if (alarmSound) alarmSound.value = state.settings.alarm_sound;
    if (currencyConfig) currencyConfig.value = state.settings.currency;

    // C. Initialize/Adjust Alarm scheduler
    if (state.settings.reminder_enabled === 1) {
      ALARM_SYSTEM.start(state.settings.reminder_interval_hours, state.settings.alarm_sound);
    } else {
      ALARM_SYSTEM.stop();
    }
  }

  // Populate Categories dropdown selectors
  function populateCategoryDropdowns(categories) {
    const addDropdown = document.getElementById('addCategory');
    const editDropdown = document.getElementById('editCategory');
    const filterDropdown = document.getElementById('expenseCategoryFilter');

    const generateOptionsHTML = (cats) => 
      cats.map(c => `<option value="${c.id}">${c.name}</option>`).join('');

    if (addDropdown) addDropdown.innerHTML = generateOptionsHTML(categories);
    if (editDropdown) editDropdown.innerHTML = generateOptionsHTML(categories);
    
    if (filterDropdown) {
      filterDropdown.innerHTML = '<option value="">All Categories</option>' + 
        categories.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
    }
  }

  // --- TAB NAVIGATION SWITCHING ---
  function setupTabSwitching() {
    tabLinks.forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        
        // Remove active from all links and sections
        tabLinks.forEach(l => l.classList.remove('active'));
        sections.forEach(s => s.classList.remove('active'));

        // Set active link
        link.classList.add('active');
        
        // Set active section
        const targetTab = link.dataset.tab;
        const targetSection = document.getElementById(`${targetTab}-section`);
        if (targetSection) targetSection.classList.add('active');

        // Update page title
        state.activeTab = targetTab;
        pageTitle.textContent = link.querySelector('span').textContent;

        // Close mobile drawer on link click
        sidebar.classList.remove('active');

        // Refresh tab data
        refreshActiveTab();
      });
    });

    // Dashboard View All shortcut
    const viewAllBtn = document.getElementById('viewAllExpensesBtn');
    if (viewAllBtn) {
      viewAllBtn.addEventListener('click', () => {
        document.getElementById('navExpenses').click();
      });
    }
  }

  // Reload data context depending on which tab is active
  function refreshActiveTab() {
    if (state.activeTab === 'dashboard') {
      loadDashboardSummary();
    } else if (state.activeTab === 'expenses') {
      loadExpensesList();
    } else if (state.activeTab === 'analytics') {
      loadAnalyticsData();
    }
  }

  // --- 1. DASHBOARD COMPILATION ---
  async function loadDashboardSummary() {
    try {
      const data = await API_CLIENT.get('/api/dashboard/summary');
      if (!data) return;

      // Populate metric values
      document.getElementById('metricToday').textContent = data.cards.today.toFixed(2);
      document.getElementById('metricWeekly').textContent = data.cards.weekly.toFixed(2);
      document.getElementById('metricMonthly').textContent = data.cards.monthly.toFixed(2);
      document.getElementById('metricTotal').textContent = data.cards.total.toFixed(2);

      // Populate recent transactions table
      const recentTableBody = document.getElementById('recentTransactionsTable');
      if (recentTableBody) {
        if (data.recentExpenses.length === 0) {
          recentTableBody.innerHTML = '<tr><td colspan="4" class="empty-state">No transactions recorded yet.</td></tr>';
        } else {
          recentTableBody.innerHTML = data.recentExpenses.map(e => `
            <tr>
              <td>${e.expense_date}</td>
              <td>
                <span class="category-badge" style="background-color: ${e.category_color}22; color: ${e.category_color};">
                  <span class="category-dot" style="background-color: ${e.category_color};"></span>
                  ${e.category_name}
                </span>
              </td>
              <td>${e.description || '-'}</td>
              <td class="amount-col">${CURRENCY_SYMBOLS[state.settings.currency] || '$'}${e.amount.toFixed(2)}</td>
            </tr>
          `).join('');
        }
      }

      // Populate Category list percentage shares
      const catList = document.getElementById('categorySummaryList');
      if (catList) {
        if (data.categoryDistribution.length === 0) {
          catList.innerHTML = '<div class="empty-state">No category distributions available.</div>';
        } else {
          catList.innerHTML = data.categoryDistribution.map(cat => `
            <div style="margin-bottom: 16px;">
              <div style="display: flex; justify-content: space-between; font-size: 13px; font-weight: 500; margin-bottom: 6px;">
                <span>${cat.name}</span>
                <span style="color: var(--text-secondary);">${cat.percentage}% (${CURRENCY_SYMBOLS[state.settings.currency] || '$'}${cat.amount.toFixed(2)})</span>
              </div>
              <div style="height: 6px; width: 100%; background-color: var(--bg-primary); border-radius: 3px; overflow: hidden;">
                <div style="height: 100%; width: ${cat.percentage}%; background-color: ${cat.color}; border-radius: 3px;"></div>
              </div>
            </div>
          `).join('');
        }
      }

    } catch (err) {
      console.error('Error loading dashboard statistics:', err);
    }
  }

  // --- 2. EXPENSE CRUD DATA TABLE ---
  async function loadExpensesList() {
    const search = document.getElementById('expenseSearch').value;
    const category = document.getElementById('expenseCategoryFilter').value;
    const startDate = document.getElementById('expenseStartDate').value;
    const endDate = document.getElementById('expenseEndDate').value;
    const sortBy = document.getElementById('expenseSortBy').value;
    const sortOrder = document.getElementById('expenseSortOrder').value;

    const queryString = `?search=${encodeURIComponent(search)}&category=${category}&startDate=${startDate}&endDate=${endDate}&sortBy=${sortBy}&sortOrder=${sortOrder}`;

    try {
      const data = await API_CLIENT.get(`/api/expenses${queryString}`);
      if (!data) return;

      state.expenses = data.expenses;
      renderExpensesTable(state.expenses);

    } catch (err) {
      console.error('Error loading expenses list:', err);
    }
  }

  function renderExpensesTable(expenses) {
    const tableBody = document.getElementById('expensesTableBody');
    if (!tableBody) return;

    if (expenses.length === 0) {
      tableBody.innerHTML = '<tr><td colspan="5" class="empty-state"><i class="lucide-frown"></i><p>No expenses found matching the search criteria.</p></td></tr>';
      return;
    }

    const symbol = CURRENCY_SYMBOLS[state.settings.currency] || '$';

    tableBody.innerHTML = expenses.map(e => `
      <tr data-id="${e.id}">
        <td>${e.expense_date}</td>
        <td>
          <span class="category-badge" style="background-color: ${e.category_color}22; color: ${e.category_color};">
            <span class="category-dot" style="background-color: ${e.category_color};"></span>
            ${e.category_name}
          </span>
        </td>
        <td>${e.description || '-'}</td>
        <td class="amount-col">${symbol}${e.amount.toFixed(2)}</td>
        <td>
          <div class="table-actions">
            <button class="btn-icon edit" onclick="window.handleEditBtnClick(${e.id})" title="Edit Transaction">
              <i class="lucide-edit-2"></i>
            </button>
            <button class="btn-icon delete" onclick="window.handleDeleteBtnClick(${e.id})" title="Delete Transaction">
              <i class="lucide-trash-2"></i>
            </button>
          </div>
        </td>
      </tr>
    `).join('');
  }

  // Filter triggers with simple typing debounce
  function setupExpenseFilters() {
    const inputs = ['expenseCategoryFilter', 'expenseStartDate', 'expenseEndDate', 'expenseSortBy', 'expenseSortOrder'];
    inputs.forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('change', loadExpensesList);
    });

    const searchInput = document.getElementById('expenseSearch');
    if (searchInput) {
      searchInput.addEventListener('input', () => {
        clearTimeout(searchDebounceTimeout);
        searchDebounceTimeout = setTimeout(loadExpensesList, 400); // 400ms debounce
      });
    }
  }

  // --- 3. ANALYTICS & CHART.JS DRAWING ---
  async function loadAnalyticsData() {
    try {
      const data = await API_CLIENT.get('/api/dashboard/summary');
      if (!data) return;

      // Populate highlights
      document.getElementById('statHighest').textContent = data.stats.highestExpense.toFixed(2);
      document.getElementById('statAverage').textContent = data.stats.averageExpense.toFixed(2);
      document.getElementById('statVolume').textContent = data.stats.transactionCount;

      renderCharts(data.monthlyTrend, data.categoryDistribution);

    } catch (err) {
      console.error('Error compiling analytics:', err);
    }
  }

  function renderCharts(trendData, categoryShare) {
    // Destruct previous charts instances before rebuilding to prevent hover flickering bug
    if (trendChartInstance) trendChartInstance.destroy();
    if (shareChartInstance) shareChartInstance.destroy();

    const trendCtx = document.getElementById('monthlyTrendChart').getContext('2d');
    const shareCtx = document.getElementById('categoryShareChart').getContext('2d');

    // A. LINE CHART: 6-Month Monthly Trend
    trendChartInstance = new Chart(trendCtx, {
      type: 'line',
      data: {
        labels: trendData.map(t => t.label),
        datasets: [{
          label: 'Spent Amount',
          data: trendData.map(t => t.amount),
          borderColor: '#3b82f6',
          backgroundColor: 'rgba(59, 130, 246, 0.1)',
          borderWidth: 3,
          fill: true,
          tension: 0.35,
          pointBackgroundColor: '#3b82f6',
          pointHoverRadius: 7
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false }
        },
        scales: {
          y: {
            grid: { color: '#334155' },
            ticks: { color: '#94a3b8' }
          },
          x: {
            grid: { display: false },
            ticks: { color: '#94a3b8' }
          }
        }
      }
    });

    // B. DOUGHNUT CHART: Category Share Distribution
    shareChartInstance = new Chart(shareCtx, {
      type: 'doughnut',
      data: {
        labels: categoryShare.map(c => c.name),
        datasets: [{
          data: categoryShare.map(c => c.amount),
          backgroundColor: categoryShare.map(c => c.color),
          borderWidth: 2,
          borderColor: '#1e293b'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'right',
            labels: { color: '#94a3b8', font: { size: 12 } }
          }
        },
        cutout: '65%'
      }
    });
  }

  // --- 4. CRUD DIALOGS / MODAL WORKFLOW ---
  function setupModals() {
    // Open Add Modal
    if (openAddModalBtn) {
      openAddModalBtn.addEventListener('click', () => {
        // Set date input to local date default
        document.getElementById('addDate').value = new Date().toISOString().split('T')[0];
        addModal.classList.add('active');
      });
    }

    // Close Modals
    closeModalBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        addModal.classList.remove('active');
        editModal.classList.remove('active');
        addExpenseForm.reset();
        editExpenseForm.reset();
      });
    });

    // Close on overlay click
    window.addEventListener('click', (e) => {
      if (e.target === addModal) addModal.classList.remove('active');
      if (e.target === editModal) editModal.classList.remove('active');
    });

    // Submit Add Form
    if (addExpenseForm) {
      addExpenseForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const categoryId = document.getElementById('addCategory').value;
        const amount = document.getElementById('addAmount').value;
        const expenseDate = document.getElementById('addDate').value;
        const description = document.getElementById('addDescription').value.trim();

        try {
          const result = await API_CLIENT.post('/api/expenses', { categoryId, amount, expenseDate, description });
          if (result) {
            addModal.classList.remove('active');
            addExpenseForm.reset();
            refreshActiveTab();
          }
        } catch (err) {
          alert(`Failed to add expense: ${err.message}`);
        }
      });
    }

    // Submit Edit Form
    if (editExpenseForm) {
      editExpenseForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const id = document.getElementById('editExpenseId').value;
        const categoryId = document.getElementById('editCategory').value;
        const amount = document.getElementById('editAmount').value;
        const expenseDate = document.getElementById('editDate').value;
        const description = document.getElementById('editDescription').value.trim();

        try {
          const result = await API_CLIENT.put(`/api/expenses/${id}`, { categoryId, amount, expenseDate, description });
          if (result) {
            editModal.classList.remove('active');
            editExpenseForm.reset();
            refreshActiveTab();
          }
        } catch (err) {
          alert(`Failed to update expense: ${err.message}`);
        }
      });
    }
  }

  // Expose triggers globally to bind in table HTML string
  window.handleEditBtnClick = async function(id) {
    try {
      const expense = state.expenses.find(e => e.id === id);
      if (!expense) return;

      document.getElementById('editExpenseId').value = expense.id;
      document.getElementById('editCategory').value = expense.category_id;
      document.getElementById('editAmount').value = expense.amount;
      document.getElementById('editDate').value = expense.expense_date;
      document.getElementById('editDescription').value = expense.description || '';

      editModal.classList.add('active');
    } catch (err) {
      console.error(err);
    }
  };

  window.handleDeleteBtnClick = async function(id) {
    if (!confirm('Are you sure you want to delete this transaction record?')) return;
    
    try {
      const result = await API_CLIENT.delete(`/api/expenses/${id}`);
      if (result) {
        refreshActiveTab();
      }
    } catch (err) {
      alert(`Deletion failed: ${err.message}`);
    }
  };

  // --- 5. REPORT GENERATOR TRIGGERS (PDF / CSV) ---
  function setupReportsHandlers() {
    const exportCsvBtn = document.getElementById('exportCsvBtn');
    const exportPdfBtn = document.getElementById('exportPdfBtn');

    // CSV Download
    if (exportCsvBtn) {
      exportCsvBtn.addEventListener('click', () => {
        // Point browser window location directly to the file stream endpoint
        window.location.href = `${API_CLIENT.baseUrl}/api/reports/csv`;
      });
    }

    // PDF Download via jsPDF
    if (exportPdfBtn) {
      exportPdfBtn.addEventListener('click', async () => {
        exportPdfBtn.disabled = true;
        exportPdfBtn.querySelector('span').textContent = 'Generating PDF...';

        try {
          const reportData = await API_CLIENT.get('/api/reports/pdf');
          if (reportData) {
            generatePdfReportFile(reportData);
          }
        } catch (err) {
          alert('Failed to generate PDF report.');
        } finally {
          exportPdfBtn.disabled = false;
          exportPdfBtn.querySelector('span').textContent = 'Generate PDF Report';
        }
      });
    }
  }

  function generatePdfReportFile(reportData) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    const symbol = CURRENCY_SYMBOLS[state.settings.currency] || '$';

    // 1. Title Banner
    doc.setFillColor(30, 41, 59); // Slate header box
    doc.rect(0, 0, 220, 40, 'F');
    
    doc.setTextColor(255, 255, 255);
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(22);
    doc.text('DAILY EXPENSE TRACKER REPORT', 15, 25);
    
    // 2. Metadata details
    doc.setTextColor(51, 65, 85);
    doc.setFontSize(10);
    doc.setFont('Helvetica', 'normal');
    doc.text(`Account Holder: ${reportData.meta.username}`, 15, 48);
    doc.text(`Account Email: ${reportData.meta.email}`, 15, 54);
    doc.text(`Generated At: ${new Date(reportData.meta.generatedAt).toLocaleString()}`, 15, 60);

    // Summary Totals Card
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(125, 45, 70, 20, 3, 3, 'FD');
    doc.setFont('Helvetica', 'bold');
    doc.text('Total Spent Summary', 130, 51);
    doc.setFontSize(14);
    doc.setTextColor(59, 130, 246);
    doc.text(`${symbol}${reportData.meta.totalAmount.toFixed(2)}`, 130, 60);

    // 3. Transactions Table Ledger
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(12);
    doc.setFont('Helvetica', 'bold');
    doc.text('Transaction Ledger Records', 15, 76);
    
    // Draw table header
    doc.setFillColor(51, 65, 85);
    doc.rect(15, 80, 180, 8, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(9);
    doc.text('Date', 18, 85);
    doc.text('Category', 45, 85);
    doc.text('Description', 85, 85);
    doc.text('Amount', 175, 85);

    // Draw table rows
    let currentY = 94;
    doc.setTextColor(51, 65, 85);
    doc.setFont('Helvetica', 'normal');

    reportData.expenses.forEach((e, idx) => {
      // Row zebra striping background
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(15, currentY - 5, 180, 7, 'F');
      }
      
      doc.text(e.expense_date, 18, currentY);
      doc.text(e.category_name, 45, currentY);
      
      const desc = e.description ? (e.description.length > 35 ? e.description.substring(0, 32) + '...' : e.description) : '-';
      doc.text(desc, 85, currentY);
      doc.text(`${symbol}${e.amount.toFixed(2)}`, 175, currentY);

      currentY += 8;

      // Add a page if table exceeds height boundaries
      if (currentY > 280) {
        doc.addPage();
        currentY = 25;
      }
    });

    // Save PDF file in browser
    doc.save(`expense_report_${new Date().toISOString().split('T')[0]}.pdf`);
  }

  // --- 6. SETTINGS & ALARM CONTROLS ---
  function setupSettingsHandlers() {
    const saveBtn = document.getElementById('saveSettingsBtn');
    const testAlarmBtn = document.getElementById('testAlarmBtn');

    // Immediate Synthesized Sound Test
    if (testAlarmBtn) {
      testAlarmBtn.addEventListener('click', () => {
        const sound = document.getElementById('alarmSound').value;
        ALARM_SYSTEM.triggerSound(sound);
      });
    }

    // Save configuration settings
    if (saveBtn) {
      saveBtn.addEventListener('submit', (e) => e.preventDefault()); // safe trigger
      
      saveBtn.addEventListener('click', async () => {
        const reminderEnabled = document.getElementById('reminderToggle').checked;
        const reminderIntervalHours = document.getElementById('reminderInterval').value;
        const alarmSound = document.getElementById('alarmSound').value;
        const currency = document.getElementById('currencyConfig').value;

        saveBtn.disabled = true;
        saveBtn.textContent = 'Saving Settings...';

        try {
          const result = await API_CLIENT.put('/api/settings', {
            reminderEnabled,
            reminderIntervalHours,
            alarmSound,
            currency
          });

          if (result) {
            state.settings = result.settings;
            applySettingsUI();
            alert('Configurations saved successfully!');
          }
        } catch (err) {
          alert(`Failed to save settings: ${err.message}`);
        } finally {
          saveBtn.disabled = false;
          saveBtn.textContent = 'Save Configuration';
        }
      });
    }
  }

  // --- LOGOUT ACTIONS ---
  async function handleLogout() {
    if (!confirm('Are you sure you want to logout?')) return;
    try {
      await API_CLIENT.post('/api/auth/logout');
      localStorage.removeItem('user');
      window.location.href = '/login.html';
    } catch (err) {
      console.error('Logout request failed:', err);
      // fallback in case network is down
      localStorage.removeItem('user');
      window.location.href = '/login.html';
    }
  }

  // Initialize application logic
  init();
});
