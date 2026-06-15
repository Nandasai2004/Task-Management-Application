const API = (() => {
  const BASE_URL = '/api';
  const TOKEN_KEY = 'aether_tasks_token';
  const USER_KEY = 'aether_tasks_user';

  const getToken = () => localStorage.getItem(TOKEN_KEY);
  const getUser = () => {
    try {
      return JSON.parse(localStorage.getItem(USER_KEY));
    } catch {
      return null;
    }
  };

  const setAuth = (token, user) => {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  };

  const clearAuth = () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  };

  const request = async (endpoint, options = {}) => {
    const url = `${BASE_URL}${endpoint}`;
    
    // Set headers
    const headers = {
      'Content-Type': 'application/json',
      ...options.headers,
    };

    const token = getToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const config = {
      ...options,
      headers,
    };

    if (config.body && typeof config.body === 'object') {
      config.body = JSON.stringify(config.body);
    }

    try {
      const response = await fetch(url, config);
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || 'Network response error');
      }
      return data;
    } catch (error) {
      console.error(`API Error on ${endpoint}:`, error);
      throw error;
    }
  };

  return {
    getToken,
    getUser,
    isAuthenticated: () => !!getToken(),
    
    register: async (username, password) => {
      const data = await request('/auth/register', {
        method: 'POST',
        body: { username, password }
      });
      setAuth(data.token, data.user);
      return data.user;
    },

    login: async (username, password) => {
      const data = await request('/auth/login', {
        method: 'POST',
        body: { username, password }
      });
      setAuth(data.token, data.user);
      return data.user;
    },

    logout: () => {
      clearAuth();
    },

    getProfile: async () => {
      return request('/auth/me');
    },

    getTasks: async () => {
      const data = await request('/tasks');
      return data.tasks;
    },

    createTask: async (taskData) => {
      const data = await request('/tasks', {
        method: 'POST',
        body: taskData
      });
      return data.task;
    },

    updateTask: async (id, taskData) => {
      const data = await request(`/tasks/${id}`, {
        method: 'PUT',
        body: taskData
      });
      return data.task;
    },

    deleteTask: async (id) => {
      return request(`/tasks/${id}`, {
        method: 'DELETE'
      });
    }
  };
})();
