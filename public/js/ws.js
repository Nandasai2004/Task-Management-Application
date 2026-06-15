const WSClient = (() => {
  let socket = null;
  let updateCallbacks = [];
  let statusCallbacks = [];
  let reconnectTimeout = null;
  let isConnecting = false;

  const getWsUrl = () => {
    const loc = window.location;
    const protocol = loc.protocol === 'https:' ? 'wss:' : 'ws:';
    const token = API.getToken();
    return `${protocol}//${loc.host}?token=${encodeURIComponent(token)}`;
  };

  const notifyStatus = (status) => {
    statusCallbacks.forEach(cb => {
      try { cb(status); } catch (e) { console.error(e); }
    });
  };

  const notifyUpdate = (data) => {
    updateCallbacks.forEach(cb => {
      try { cb(data); } catch (e) { console.error(e); }
    });
  };

  const connect = () => {
    if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
      return;
    }
    
    if (!API.isAuthenticated()) {
      return;
    }

    isConnecting = true;
    notifyStatus('connecting');

    try {
      socket = new WebSocket(getWsUrl());

      socket.onopen = () => {
        isConnecting = false;
        notifyStatus('connected');
        if (reconnectTimeout) {
          clearTimeout(reconnectTimeout);
          reconnectTimeout = null;
        }
      };

      socket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          notifyUpdate(data);
        } catch (err) {
          console.error('Failed to parse WebSocket message:', err);
        }
      };

      socket.onclose = () => {
        notifyStatus('disconnected');
        socket = null;
        // Auto reconnect after 3 seconds
        if (!reconnectTimeout && API.isAuthenticated()) {
          reconnectTimeout = setTimeout(() => {
            reconnectTimeout = null;
            connect();
          }, 3000);
        }
      };

      socket.onerror = (error) => {
        console.error('WebSocket connection error:', error);
        socket.close();
      };

    } catch (err) {
      console.error('Error starting WebSocket connection:', err);
      notifyStatus('disconnected');
      // Retry
      if (!reconnectTimeout && API.isAuthenticated()) {
        reconnectTimeout = setTimeout(() => {
          reconnectTimeout = null;
          connect();
        }, 5000);
      }
    }
  };

  const disconnect = () => {
    if (reconnectTimeout) {
      clearTimeout(reconnectTimeout);
      reconnectTimeout = null;
    }
    if (socket) {
      socket.close();
      socket = null;
    }
    notifyStatus('offline');
  };

  return {
    connect,
    disconnect,
    onUpdate: (cb) => {
      if (typeof cb === 'function') updateCallbacks.push(cb);
    },
    onStateChange: (cb) => {
      if (typeof cb === 'function') {
        statusCallbacks.push(cb);
        // Immediately notify current state
        if (socket) {
          if (socket.readyState === WebSocket.OPEN) cb('connected');
          else if (socket.readyState === WebSocket.CONNECTING) cb('connecting');
          else cb('disconnected');
        } else {
          cb('offline');
        }
      }
    }
  };
})();
