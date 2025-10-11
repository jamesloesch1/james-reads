// Background service worker for James Reads extension

console.log('James Reads background worker loaded');

// Configuration
const CONFIG = {
  APP_BASE_URL: 'http://localhost:3000', // Will be updated for production
  MAX_RETRIES: 3,
  RETRY_DELAYS: [500, 1500, 3500], // Exponential backoff
};

// State tracking
let syncStats = {
  totalInserted: 0,
  totalSkipped: 0,
  totalErrors: 0,
};

// Utility functions
function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function retryWithBackoff(fn, maxRetries = CONFIG.MAX_RETRIES) {
  let lastError;
  
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      console.warn(`Attempt ${attempt + 1} failed:`, error);
      
      if (attempt < maxRetries - 1) {
        const delay = CONFIG.RETRY_DELAYS[attempt] || CONFIG.RETRY_DELAYS[CONFIG.RETRY_DELAYS.length - 1];
        console.log(`Retrying in ${delay}ms...`);
        await wait(delay);
      }
    }
  }
  
  throw lastError;
}

async function sendHighlightsToAPI(highlights) {
  const url = `${CONFIG.APP_BASE_URL}/api/import`;
  
  console.log(`Sending ${highlights.length} highlights to API`);
  
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(highlights),
  });
  
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
  }
  
  const result = await response.json();
  console.log('API response:', result);
  
  return result;
}

// Message handling
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('Background worker received message:', message);
  
  switch (message.type) {
    case 'HIGHLIGHTS_CHUNK':
      handleHighlightsChunk(message.data);
      break;
      
    case 'SYNC_PROGRESS':
      // Forward progress updates to popup
      chrome.runtime.sendMessage({
        type: 'SYNC_PROGRESS',
        data: message.data
      });
      break;
      
    case 'SYNC_COMPLETE':
      handleSyncComplete(message.data);
      break;
      
    case 'SYNC_ERROR':
      handleSyncError(message.data);
      break;
      
    default:
      // Forward other messages to popup
      chrome.runtime.sendMessage(message);
  }
  
  sendResponse({ received: true });
});

async function handleHighlightsChunk(highlights) {
  try {
    const result = await retryWithBackoff(() => sendHighlightsToAPI(highlights));
    
    // Update stats
    syncStats.totalInserted += result.insertedCount || 0;
    syncStats.totalSkipped += result.skippedCount || 0;
    
    // Forward success to popup
    chrome.runtime.sendMessage({
      type: 'CHUNK_SUCCESS',
      data: {
        chunkSize: highlights.length,
        insertedCount: result.insertedCount || 0,
        skippedCount: result.skippedCount || 0,
        totalStats: syncStats
      }
    });
    
  } catch (error) {
    console.error('Failed to send highlights chunk:', error);
    syncStats.totalErrors++;
    
    // Forward error to popup
    chrome.runtime.sendMessage({
      type: 'CHUNK_ERROR',
      data: {
        error: error.message,
        chunkSize: highlights.length,
        totalStats: syncStats
      }
    });
  }
}

function handleSyncComplete(data) {
  console.log('Sync completed:', data);
  
  // Reset stats for next sync
  syncStats = { totalInserted: 0, totalSkipped: 0, totalErrors: 0 };
  
  // Forward to popup
  chrome.runtime.sendMessage({
    type: 'SYNC_COMPLETE',
    data: {
      ...data,
      finalStats: syncStats
    }
  });
}

function handleSyncError(data) {
  console.error('Sync error:', data);
  
  // Forward to popup
  chrome.runtime.sendMessage({
    type: 'SYNC_ERROR',
    data: data
  });
}

// Extension installation/update handling
chrome.runtime.onInstalled.addListener((details) => {
  console.log('Extension installed/updated:', details);
  
  if (details.reason === 'install') {
    // Set default settings
    chrome.storage.local.set({
      acknowledged: false,
      appBaseUrl: CONFIG.APP_BASE_URL
    });
  }
});

// Handle extension startup
chrome.runtime.onStartup.addListener(() => {
  console.log('Extension started');
});

// Health check - ping the app to ensure it's running
async function healthCheck() {
  try {
    const response = await fetch(`${CONFIG.APP_BASE_URL}/api/health`, {
      method: 'GET',
    });
    
    if (response.ok) {
      console.log('App health check passed');
      return true;
    } else {
      console.warn('App health check failed:', response.status);
      return false;
    }
  } catch (error) {
    console.warn('App health check failed:', error);
    return false;
  }
}

// Periodic health check (every 5 minutes when extension is active)
setInterval(healthCheck, 5 * 60 * 1000);

console.log('James Reads background worker initialized');
