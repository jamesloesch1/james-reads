// Popup script for James Reads extension

let isSyncing = false;

// DOM elements
const openNotebookBtn = document.getElementById('openNotebook');
const startSyncBtn = document.getElementById('startSync');
const progressDiv = document.getElementById('progress');
const progressFill = document.getElementById('progressFill');
const progressText = document.getElementById('progressText');
const statusDiv = document.getElementById('status');
const acknowledgeCheckbox = document.getElementById('acknowledge');

// Check if user has acknowledged the disclosure
chrome.storage.local.get(['acknowledged'], (result) => {
  if (result.acknowledged) {
    acknowledgeCheckbox.checked = true;
    updateSyncButtonState();
  }
});

// Event listeners
openNotebookBtn.addEventListener('click', () => {
  chrome.tabs.create({ url: 'https://read.amazon.com/notebook' });
});

acknowledgeCheckbox.addEventListener('change', () => {
  chrome.storage.local.set({ acknowledged: acknowledgeCheckbox.checked });
  updateSyncButtonState();
});

startSyncBtn.addEventListener('click', async () => {
  if (isSyncing) return;
  
  try {
    // Get the active tab
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    if (!tab.url || !tab.url.includes('read.amazon.com/notebook')) {
      showStatus('Please open Kindle Notebook first', 'error');
      return;
    }
    
    isSyncing = true;
    startSyncBtn.disabled = true;
    startSyncBtn.textContent = '🔄 Syncing...';
    showProgress();
    
    // Send message to content script to start scraping
    chrome.tabs.sendMessage(tab.id, { action: 'START_SYNC' });
    
  } catch (error) {
    console.error('Error starting sync:', error);
    showStatus('Failed to start sync', 'error');
    resetUI();
  }
});

// Listen for messages from content script and background worker
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('Popup received message:', message);
  
  switch (message.type) {
    case 'SYNC_PROGRESS':
      updateProgress(message.data);
      break;
      
    case 'SYNC_COMPLETE':
      showStatus(`Sync complete! ${message.data.totalHighlightsScraped} highlights processed`, 'success');
      resetUI();
      break;
      
    case 'SYNC_ERROR':
      showStatus(`Sync error: ${message.data.error}`, 'error');
      resetUI();
      break;
      
    case 'SELECTOR_FAILURE':
      showStatus(`Failed to find page elements. Please refresh the page and try again.`, 'error');
      resetUI();
      break;
      
    case 'NOT_LOGGED_IN':
      showStatus('Please log in to Amazon and try again', 'error');
      resetUI();
      break;
      
    case 'NO_BOOKS_FOUND':
      showStatus('No books detected on this page', 'error');
      resetUI();
      break;
  }
});

function updateSyncButtonState() {
  startSyncBtn.disabled = !acknowledgeCheckbox.checked || isSyncing;
}

function showProgress() {
  progressDiv.classList.add('active');
  hideStatus();
}

function hideProgress() {
  progressDiv.classList.remove('active');
}

function updateProgress(data) {
  const { booksProcessed = 0, highlightsScraped = 0, chunksSent = 0, errors = 0 } = data;
  
  progressText.textContent = `Books: ${booksProcessed} | Highlights: ${highlightsScraped} | Chunks: ${chunksSent}${errors > 0 ? ` | Errors: ${errors}` : ''}`;
  
  // Simple progress calculation - could be more sophisticated
  const progressPercent = Math.min((highlightsScraped / 1000) * 100, 100);
  progressFill.style.width = `${progressPercent}%`;
}

function showStatus(text, type) {
  statusDiv.textContent = text;
  statusDiv.className = `status ${type}`;
  hideProgress();
}

function hideStatus() {
  statusDiv.className = 'status';
}

function resetUI() {
  isSyncing = false;
  startSyncBtn.disabled = !acknowledgeCheckbox.checked;
  startSyncBtn.textContent = '🔄 Start Sync';
  hideProgress();
  
  // Hide status after 5 seconds
  setTimeout(() => {
    hideStatus();
  }, 5000);
}

// Initialize UI state
updateSyncButtonState();
