document.addEventListener('DOMContentLoaded', () => {
  // Check if opened via file protocol
  if (window.location.protocol === 'file:') {
    const warning = document.getElementById('file-protocol-warning');
    if (warning) warning.classList.remove('d-none');
  }

  // DOM Elements
  const authSection = document.getElementById('auth-section');
  const authTitle = document.getElementById('auth-title');
  const authSubtitle = document.getElementById('auth-subtitle');
  const authForm = document.getElementById('auth-form');
  const authUsernameInput = document.getElementById('auth-username');
  const authPasswordInput = document.getElementById('auth-password');
  const authBtn = document.getElementById('auth-btn');
  const authToggleText = document.getElementById('auth-toggle-text');
  const authToggleLink = document.getElementById('auth-toggle-link');

  const dashboardSection = document.getElementById('dashboard-section');
  const avatarChar = document.getElementById('avatar-char');
  const userDisplay = document.getElementById('user-display');
  const logoutBtn = document.getElementById('logout-btn');
  const wsPulse = document.getElementById('ws-pulse');
  const wsStatus = document.getElementById('ws-status');

  const createTaskForm = document.getElementById('create-task-form');
  const taskTitleInput = document.getElementById('task-title');
  const taskDescInput = document.getElementById('task-desc');
  const taskDueInput = document.getElementById('task-due');

  const statTotal = document.getElementById('stat-total');
  const statPending = document.getElementById('stat-pending');
  const statProgress = document.getElementById('stat-progress');
  const statCompleted = document.getElementById('stat-completed');

  const searchInput = document.getElementById('search-input');
  const filterPills = document.querySelectorAll('.filter-pill');
  const tasksContainer = document.getElementById('tasks-container');

  const editModal = document.getElementById('edit-modal');
  const editTaskForm = document.getElementById('edit-task-form');
  const editTaskIdInput = document.getElementById('edit-task-id');
  const editTaskTitleInput = document.getElementById('edit-task-title');
  const editTaskDescInput = document.getElementById('edit-task-desc');
  const editTaskStatusSelect = document.getElementById('edit-task-status');
  const editTaskDueInput = document.getElementById('edit-task-due');
  const cancelEditBtn = document.getElementById('cancel-edit-btn');
  const closeModalBtn = document.getElementById('close-modal-btn');

  const toastContainer = document.getElementById('toast-container');

  // Application State
  let tasks = [];
  let currentFilter = 'all';
  let searchQuery = '';
  let isLoginMode = true;

  // --- UI UTILITIES ---

  // Show dynamic toast notifications
  const showToast = (message, type = 'info') => {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    let icon = '';
    if (type === 'success') {
      icon = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right:8px;"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
    } else if (type === 'error') {
      icon = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right:8px;"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>`;
    } else {
      icon = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right:8px;"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>`;
    }

    toast.innerHTML = `
      <div style="display:flex; align-items:center;">
        ${icon}
        <span>${message}</span>
      </div>
      <button class="action-icon-btn" style="margin-left: 12px; padding: 2px;" onclick="this.parentElement.remove()">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
      </button>
    `;
    
    toastContainer.appendChild(toast);
    
    // Auto remove
    setTimeout(() => {
      if (toast.parentElement) {
        toast.style.animation = 'slideIn 0.3s cubic-bezier(0.16, 1, 0.3, 1) reverse';
        setTimeout(() => toast.remove(), 280);
      }
    }, 4000);
  };

  // Convert raw status labels to friendly texts
  const getStatusLabel = (status) => {
    switch (status) {
      case 'pending': return 'Pending';
      case 'in_progress': return 'In Progress';
      case 'completed': return 'Completed';
      default: return status;
    }
  };

  // Format Dates
  const formatDateForDisplay = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const isOverdue = (dateString, status) => {
    if (!dateString || status === 'completed') return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dueDate = new Date(dateString);
    dueDate.setHours(0, 0, 0, 0);
    return dueDate < today;
  };

  // Toggle Loading State of buttons
  const setBtnLoading = (btnElement, isLoading, text = 'Submit') => {
    if (isLoading) {
      btnElement.disabled = true;
      btnElement.innerHTML = `
        <svg class="animate-spin" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="animation: spin 1s linear infinite;"><circle cx="12" cy="12" r="10" stroke-opacity="0.25"></circle><path d="M4 12a8 8 0 0 1 8-8V0C5.373 0 0 5.373 0 12h4z"></path></svg>
        <span>Loading...</span>
      `;
    } else {
      btnElement.disabled = false;
      btnElement.innerHTML = text;
    }
  };

  // Inject dynamic spin animation styles
  const style = document.createElement('style');
  style.innerHTML = `@keyframes spin { to { transform: rotate(360deg); } }`;
  document.head.appendChild(style);


  // --- AUTH ACTIONS ---

  const handleAuthentication = async (e) => {
    e.preventDefault();
    const username = authUsernameInput.value.trim();
    const password = authPasswordInput.value;

    if (!username || !password) {
      showToast('All fields are required', 'error');
      return;
    }

    setBtnLoading(authBtn, true, isLoginMode ? 'Login' : 'Sign Up');

    try {
      if (isLoginMode) {
        const user = await API.login(username, password);
        showToast(`Welcome back, ${user.username}!`, 'success');
      } else {
        const user = await API.register(username, password);
        showToast(`Account successfully created, ${user.username}!`, 'success');
      }
      authForm.reset();
      checkAuthStatus();
    } catch (err) {
      showToast(err.message || 'Authentication failed', 'error');
      setBtnLoading(authBtn, false, isLoginMode ? 'Login' : 'Sign Up');
    }
  };

  const checkAuthStatus = async () => {
    if (API.isAuthenticated()) {
      try {
        // Verify credentials with backend
        const profile = await API.getProfile();
        const user = profile.user;
        userDisplay.textContent = user.username;
        avatarChar.textContent = user.username.charAt(0);

        authSection.classList.add('d-none');
        dashboardSection.classList.remove('d-none');

        // Connect WebSocket and fetch tasks
        WSClient.connect();
        await fetchTasks();
      } catch (err) {
        console.error('Session verification failed, logging out:', err);
        handleLogout();
      }
    } else {
      authSection.classList.remove('d-none');
      dashboardSection.classList.add('d-none');
      WSClient.disconnect();
      tasks = [];
    }
  };

  const handleLogout = () => {
    API.logout();
    WSClient.disconnect();
    checkAuthStatus();
    showToast('Logged out successfully', 'info');
  };

  // Switch Login / Sign Up UI
  const toggleAuthMode = (e) => {
    e.preventDefault();
    isLoginMode = !isLoginMode;
    if (isLoginMode) {
      authTitle.textContent = 'Welcome to AetherTasks';
      authSubtitle.textContent = 'Login to orchestrate your workspace';
      authBtn.innerHTML = `<span>Login</span> <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>`;
      authToggleText.textContent = "Don't have an account?";
      authToggleLink.textContent = 'Sign Up';
    } else {
      authTitle.textContent = 'Join AetherTasks';
      authSubtitle.textContent = 'Start orchestrating tasks instantly';
      authBtn.innerHTML = `<span>Create Account</span> <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>`;
      authToggleText.textContent = 'Already registered?';
      authToggleLink.textContent = 'Login';
    }
  };

  // --- TASK ACTIONS & RENDERING ---

  const fetchTasks = async () => {
    try {
      tasks = await API.getTasks();
      renderTasks();
      updateStats();
    } catch (err) {
      showToast('Could not load tasks', 'error');
    }
  };

  const handleCreateTask = async (e) => {
    e.preventDefault();
    const title = taskTitleInput.value.trim();
    const description = taskDescInput.value.trim();
    const dueDate = taskDueInput.value;

    if (!title) {
      showToast('Task title is required', 'error');
      return;
    }

    try {
      await API.createTask({ title, description, dueDate });
      createTaskForm.reset();
      showToast('Task created successfully', 'success');
      // No local rendering needed! The WebSocket update broadcast handles it!
    } catch (err) {
      showToast(err.message || 'Failed to create task', 'error');
    }
  };

  const handleUpdateTaskStatus = async (id, currentStatus) => {
    // Determine next status: pending -> in_progress -> completed -> pending
    let nextStatus = 'pending';
    if (currentStatus === 'pending') nextStatus = 'in_progress';
    else if (currentStatus === 'in_progress') nextStatus = 'completed';

    try {
      await API.updateTask(id, { status: nextStatus });
      // The WebSocket update broadcast handles it!
    } catch (err) {
      showToast('Failed to update status', 'error');
    }
  };

  const handleTaskDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this task?')) return;
    try {
      await API.deleteTask(id);
      showToast('Task deleted successfully', 'success');
      // WebSocket triggers re-render
    } catch (err) {
      showToast('Failed to delete task', 'error');
    }
  };

  // Modal actions
  const openEditModal = (task) => {
    editTaskIdInput.value = task.id;
    editTaskTitleInput.value = task.title;
    editTaskDescInput.value = task.description || '';
    editTaskStatusSelect.value = task.status;
    editTaskDueInput.value = task.dueDate ? task.dueDate.split('T')[0] : '';
    editModal.classList.add('active');
  };

  const closeEditModal = () => {
    editModal.classList.remove('active');
    editTaskForm.reset();
  };

  const handleEditTaskSubmit = async (e) => {
    e.preventDefault();
    const id = editTaskIdInput.value;
    const title = editTaskTitleInput.value.trim();
    const description = editTaskDescInput.value.trim();
    const status = editTaskStatusSelect.value;
    const dueDate = editTaskDueInput.value || null;

    if (!title) {
      showToast('Title is required', 'error');
      return;
    }

    try {
      await API.updateTask(id, { title, description, status, dueDate });
      closeEditModal();
      showToast('Task updated successfully', 'success');
    } catch (err) {
      showToast('Failed to update task', 'error');
    }
  };

  // Render task elements to feed
  const renderTasks = () => {
    tasksContainer.innerHTML = '';
    
    // Apply filters and search queries
    const filteredTasks = tasks.filter(task => {
      const matchesFilter = currentFilter === 'all' || task.status === currentFilter;
      const matchesSearch = task.title.toLowerCase().includes(searchQuery) ||
                            (task.description && task.description.toLowerCase().includes(searchQuery));
      return matchesFilter && matchesSearch;
    });

    if (filteredTasks.length === 0) {
      tasksContainer.innerHTML = `
        <div class="empty-state">
          <span class="empty-state-icon">🛡️</span>
          <h3>No tasks found</h3>
          <p>${searchQuery ? 'Try modifying your search queries' : 'Get started by creating your first task in the left sidebar!'}</p>
        </div>
      `;
      return;
    }

    filteredTasks.forEach(task => {
      const card = document.createElement('div');
      card.className = `task-card ${task.status}`;
      card.setAttribute('data-id', task.id);

      const isTaskOverdue = isOverdue(task.dueDate, task.status);

      card.innerHTML = `
        <div class="task-header">
          <h4 class="task-title">${escapeHTML(task.title)}</h4>
          <button class="btn-status-toggle" title="Advance status flag">${getStatusLabel(task.status)}</button>
        </div>
        <div class="task-body">${escapeHTML(task.description || 'No description provided')}</div>
        <div class="task-footer">
          <div class="task-due-date ${isTaskOverdue ? 'overdue' : ''}">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
            <span>${task.dueDate ? formatDateForDisplay(task.dueDate) + (isTaskOverdue ? ' (Overdue)' : '') : 'No due date'}</span>
          </div>
          <div class="task-actions">
            <button class="action-icon-btn edit-btn" title="Edit details">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
            </button>
            <button class="action-icon-btn delete delete-btn" title="Remove task">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>
            </button>
          </div>
        </div>
      `;

      // Click anywhere on card (except interactive tags) to edit task details
      card.addEventListener('click', (e) => {
        if (e.target.closest('.action-icon-btn') || e.target.closest('.btn-status-toggle')) {
          return;
        }
        openEditModal(task);
      });

      // Event handlers inside card
      card.querySelector('.btn-status-toggle').addEventListener('click', (e) => {
        e.stopPropagation();
        handleUpdateTaskStatus(task.id, task.status);
      });

      card.querySelector('.edit-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        openEditModal(task);
      });

      card.querySelector('.delete-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        handleTaskDelete(task.id);
      });

      tasksContainer.appendChild(card);
    });
  };

  // Escaping user input HTML to avoid XSS injections
  const escapeHTML = (str) => {
    return str.replace(/[&<>'"]/g, 
      tag => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        "'": '&#39;',
        '"': '&quot;'
      }[tag] || tag)
    );
  };

  const updateStats = () => {
    const total = tasks.length;
    const pending = tasks.filter(t => t.status === 'pending').length;
    const progress = tasks.filter(t => t.status === 'in_progress').length;
    const completed = tasks.filter(t => t.status === 'completed').length;

    statTotal.textContent = total;
    statPending.textContent = pending;
    statProgress.textContent = progress;
    statCompleted.textContent = completed;
  };


  // --- REAL-TIME WEBSOCKET MAPPING ---

  WSClient.onStateChange((state) => {
    // Set UI indicators
    wsPulse.className = 'pulse-dot';
    
    if (state === 'connected') {
      wsPulse.classList.add('connected');
      wsStatus.textContent = 'Synced';
    } else if (state === 'connecting') {
      wsStatus.textContent = 'Syncing...';
    } else if (state === 'disconnected') {
      wsStatus.textContent = 'Reconnecting...';
    } else {
      wsStatus.textContent = 'Offline';
    }
  });

  WSClient.onUpdate(({ action, task }) => {
    if (action === 'create') {
      // Avoid inserting duplicates
      if (!tasks.some(t => t.id === task.id)) {
        tasks.unshift(task); // Place new tasks at the top
        showToast(`Real-time: Task "${task.title}" created.`, 'info');
      }
    } else if (action === 'update') {
      const index = tasks.findIndex(t => t.id === task.id);
      if (index !== -1) {
        tasks[index] = { ...tasks[index], ...task };
        showToast(`Real-time: Task "${task.title}" updated.`, 'info');
      }
    } else if (action === 'delete') {
      const index = tasks.findIndex(t => t.id === task.id);
      if (index !== -1) {
        const deletedTitle = tasks[index].title;
        tasks.splice(index, 1);
        showToast(`Real-time: Task "${deletedTitle}" deleted.`, 'info');
      }
    }
    
    renderTasks();
    updateStats();
  });


  // --- SYSTEM LOGISTICS & EVENTS ---

  // Auth Toggle Action
  authToggleLink.addEventListener('click', toggleAuthMode);
  authForm.addEventListener('submit', handleAuthentication);
  logoutBtn.addEventListener('click', handleLogout);

  // Task Submissions
  createTaskForm.addEventListener('submit', handleCreateTask);
  editTaskForm.addEventListener('submit', handleEditTaskSubmit);

  // Modal controls
  cancelEditBtn.addEventListener('click', closeEditModal);
  closeModalBtn.addEventListener('click', closeEditModal);
  window.addEventListener('click', (e) => {
    if (e.target === editModal) closeEditModal();
  });

  // Filters
  filterPills.forEach(pill => {
    pill.addEventListener('click', () => {
      filterPills.forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      currentFilter = pill.getAttribute('data-filter');
      renderTasks();
    });
  });

  // Search input with simple debounce
  let searchTimer;
  searchInput.addEventListener('input', (e) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      searchQuery = e.target.value.toLowerCase().trim();
      renderTasks();
    }, 250);
  });

  // Start initialization
  checkAuthStatus();
});
