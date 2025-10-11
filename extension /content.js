// Content script for scraping Kindle Notebook
// Runs on https://read.amazon.com/notebook*

console.log('James Reads content script loaded');

// Configuration
const CONFIG = {
  CHUNK_SIZE: 200,
  DELAY_MIN: 800,
  DELAY_MAX: 1400,
  POST_DELAY_MIN: 300,
  POST_DELAY_MAX: 600,
  MAX_RETRIES: 3,
};

// Selectors - based on actual Kindle Notebook HTML structure
const SELECTORS = {
  // Main containers - based on actual page structure
  notebookContainer: [
    '#annotation-scroller',
    '.kp-notebook-scroller-addon',
    '.kp-notebook-annotation-container'
  ],
  
  // Book info - from the actual page structure
  bookTitle: [
    'h3.a-color-base.kp-notebook-selectable.kp-notebook-metadata',
    '.kp-notebook-metadata h3'
  ],
  bookAuthor: [
    'p.a-color-secondary.kp-notebook-selectable.kp-notebook-metadata',
    '.kp-notebook-metadata p'
  ],
  
  // Highlight elements - based on actual structure
  highlightContainer: [
    '#kp-notebook-annotations',
    '.kp-notebook-annotations'
  ],
  highlightItem: [
    '[id^="QTFOUTNOVU1IUUtCMjc6QjBDNEo4WUg0MTo"]',
    '.kp-notebook-row-separator'
  ],
  highlightText: [
    '.kp-notebook-highlight span#highlight',
    '.kp-notebook-highlight .a-color-base'
  ],
  highlightLocation: [
    '#annotationHighlightHeader',
    '.kp-notebook-metadata'
  ],
  
  // Pagination
  loadMoreBtn: [
    '#kp-notebook-annotations-spinner',
    '.kp-notebook-spinner'
  ],
  
  // Login detection
  loginPrompt: [
    '[data-testid="login-prompt"]',
    '.login-prompt',
    '.sign-in',
    '[href*="sign-in"]'
  ],
};

let isScraping = false;
let stats = {
  booksProcessed: 0,
  highlightsScraped: 0,
  chunksSent: 0,
  errors: 0,
};

// Utility functions
function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function randomDelay(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function normalizeText(text) {
  if (!text) return '';
  return text.trim().replace(/\s+/g, ' ');
}

function generateHash(title, author, text, location) {
  const normalized = `${normalizeText(title).toLowerCase()}|${normalizeText(author).toLowerCase()}|${normalizeText(text)}|${normalizeText(location)}`;
  
  // Simple hash function for client-side deduplication
  let hash = 0;
  for (let i = 0; i < normalized.length; i++) {
    const char = normalized.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  return hash.toString();
}

function findElementBySelectors(selectorArray, parent = document) {
  for (const selector of selectorArray) {
    try {
      const element = parent.querySelector(selector);
      if (element) return element;
    } catch (e) {
      console.warn(`Invalid selector: ${selector}`, e);
    }
  }
  return null;
}

function findElementsBySelectors(selectorArray, parent = document) {
  for (const selector of selectorArray) {
    try {
      const elements = parent.querySelectorAll(selector);
      if (elements.length > 0) return Array.from(elements);
    } catch (e) {
      console.warn(`Invalid selector: ${selector}`, e);
    }
  }
  return [];
}

// Main scraping functions
async function checkIfLoggedIn() {
  console.log('Checking if user is logged in...');
  
  // TEMPORARY: For debugging, we can force this to return true
  // Remove this in production
  const forceLoggedIn = window.location.search.includes('force_login=true');
  if (forceLoggedIn) {
    console.log('Force login mode enabled for debugging');
    return true;
  }
  
  // Multiple ways to detect if user is logged in
  const loginPrompt = findElementBySelectors(SELECTORS.loginPrompt);
  console.log('Login prompt found:', !!loginPrompt);
  
  // Check for common logged-in indicators
  const loggedInIndicators = [
    // Look for user account elements
    '[data-testid="user-menu"]',
    '.user-menu',
    '[aria-label*="Account"]',
    '[aria-label*="Profile"]',
    // Look for notebook content
    '[data-testid="notebook-container"]',
    '.notebook-container',
    'main',
    // Look for book elements (if logged in, there should be books)
    '[href*="/notebook?ref_="]',
    '.book-item',
    '[data-testid="book-item"]'
  ];
  
  for (const selector of loggedInIndicators) {
    try {
      const element = document.querySelector(selector);
      if (element) {
        console.log(`Found logged-in indicator: ${selector}`);
        return true;
      }
    } catch (e) {
      console.warn(`Error checking selector ${selector}:`, e);
    }
  }
  
  // Check URL for logged-in state
  const currentUrl = window.location.href;
  console.log('Current URL:', currentUrl);
  
  // If we're on the notebook page and not redirected to login, probably logged in
  if (currentUrl.includes('/notebook') && !currentUrl.includes('sign-in')) {
    console.log('On notebook page without sign-in redirect - assuming logged in');
    return true;
  }
  
  // Final check: look for any content that suggests we're logged in
  const hasContent = document.querySelector('main, .content, [role="main"]') !== null;
  console.log('Has main content:', hasContent);
  
  if (hasContent && !loginPrompt) {
    console.log('Has content and no login prompt - assuming logged in');
    return true;
  }
  
  console.log('Login check result:', !loginPrompt && hasContent);
  return !loginPrompt && hasContent;
}

async function waitForPageLoad() {
  const maxWait = 10000; // 10 seconds
  const startTime = Date.now();
  
  console.log('Waiting for page to load...');
  
  while (Date.now() - startTime < maxWait) {
    // Check for any of the notebook container selectors
    const container = findElementBySelectors(SELECTORS.notebookContainer);
    if (container) {
      console.log('Notebook container found:', container.tagName, container.className);
      return true;
    }
    
    // Also check if the page has any content at all
    const hasContent = document.querySelector('main, .content, [role="main"], body > div') !== null;
    if (hasContent) {
      console.log('Page has main content, assuming loaded');
      return true;
    }
    
    // Check if we can find any book elements (page might be loaded)
    const bookElements = findElementsBySelectors(SELECTORS.bookItem);
    if (bookElements.length > 0) {
      console.log(`Found ${bookElements.length} book elements, page appears loaded`);
      return true;
    }
    
    console.log('Still waiting for page load...');
    await wait(500);
  }
  
  console.error('Page load timeout - notebook container not found');
  console.log('Available elements on page:');
  console.log('- main:', document.querySelector('main'));
  console.log('- body > div:', document.querySelector('body > div'));
  console.log('- [role="main"]:', document.querySelector('[role="main"]'));
  console.log('- .content:', document.querySelector('.content'));
  
  // Even if we can't find the specific container, if we have book elements, proceed
  const bookElements = findElementsBySelectors(SELECTORS.bookItem);
  if (bookElements.length > 0) {
    console.log(`Found ${bookElements.length} book elements despite timeout, proceeding anyway`);
    return true;
  }
  
  return false;
}

async function discoverBooks() {
  console.log('Discovering books...');
  
  // Check if we're on a book detail page (showing highlights for one book)
  const bookTitle = findElementBySelectors(SELECTORS.bookTitle);
  const bookAuthor = findElementBySelectors(SELECTORS.bookAuthor);
  
  if (bookTitle && bookAuthor) {
    console.log('Found book detail page - this page shows highlights for one book');
    console.log(`Book: "${bookTitle.textContent}" by "${bookAuthor.textContent}"`);
    
    // Create a mock book element representing this page
    const mockBookElement = {
      textContent: bookTitle.textContent,
      href: window.location.href,
      isDetailPage: true
    };
    
    return [mockBookElement];
  }
  
  // If not on a detail page, look for book list elements
  console.log('Not on book detail page, looking for book list...');
  return [];
}

async function extractBookInfo(bookElement) {
  let title, author;
  
  if (bookElement.isDetailPage) {
    // We're on a detail page, extract from the page directly
    const titleElement = findElementBySelectors(SELECTORS.bookTitle);
    const authorElement = findElementBySelectors(SELECTORS.bookAuthor);
    
    title = titleElement?.textContent?.trim() || 'Unknown Title';
    author = authorElement?.textContent?.trim() || 'Unknown Author';
  } else {
    // We're on a book list page, extract from the book element
    title = findElementBySelectors(SELECTORS.bookTitle, bookElement)?.textContent?.trim() || 
            bookElement.textContent?.trim() || 
            'Unknown Title';
    
    author = findElementBySelectors(SELECTORS.bookAuthor, bookElement)?.textContent?.trim() || 
             'Unknown Author';
  }
  
  console.log(`Extracted book info: "${title}" by "${author}"`);
  
  return { title, author };
}

async function clickBook(bookElement) {
  try {
    // If we're already on a detail page, no need to click
    if (bookElement.isDetailPage) {
      console.log('Already on book detail page, no need to click');
      return true;
    }
    
    bookElement.click();
    await wait(randomDelay(CONFIG.DELAY_MIN, CONFIG.DELAY_MAX));
    return true;
  } catch (error) {
    console.error('Error clicking book:', error);
    return false;
  }
}

async function extractHighlights() {
  const highlights = [];
  
  // Find highlight container
  const highlightContainer = findElementBySelectors(SELECTORS.highlightContainer);
  if (!highlightContainer) {
    console.log('No highlight container found');
    return highlights;
  }
  
  console.log('Found highlight container, looking for highlights...');
  
  // Find all highlight items using the actual HTML structure
  const highlightItems = highlightContainer.querySelectorAll('[id^="QTFOUTNOVU1IUUtCMjc6QjBDNEo4WUg0MTo"]');
  console.log(`Found ${highlightItems.length} highlight items`);
  
  for (const item of highlightItems) {
    try {
      // Extract highlight text
      const highlightElement = item.querySelector('.kp-notebook-highlight span#highlight');
      const text = highlightElement?.textContent?.trim() || '';
      
      // Extract location from the annotation header
      const locationElement = item.querySelector('#annotationHighlightHeader');
      const locationText = locationElement?.textContent?.trim() || '';
      
      // Parse location number from text like "Yellow highlight | Location: 355"
      let location = '';
      const locationMatch = locationText.match(/Location:\s*([0-9,]+)/);
      if (locationMatch) {
        location = locationMatch[1];
      }
      
      if (text && text.length > 0) {
        highlights.push({
          text: normalizeText(text),
          location: normalizeText(location),
          date: '', // Date not available in this structure
        });
        
        console.log(`Extracted highlight: "${text.substring(0, 50)}..." at location ${location}`);
      }
    } catch (error) {
      console.error('Error extracting highlight:', error);
      stats.errors++;
    }
  }
  
  console.log(`Successfully extracted ${highlights.length} highlights`);
  return highlights;
}

async function handlePagination() {
  const loadMoreBtn = findElementBySelectors(SELECTORS.loadMoreBtn);
  
  if (loadMoreBtn && loadMoreBtn.offsetParent !== null) {
    console.log('Loading more highlights...');
    loadMoreBtn.click();
    await wait(randomDelay(CONFIG.DELAY_MIN, CONFIG.DELAY_MAX));
    return true;
  }
  
  // Try infinite scroll approach
  const highlightContainer = findElementBySelectors(SELECTORS.highlightContainer);
  if (highlightContainer) {
    const initialHeight = highlightContainer.scrollHeight;
    highlightContainer.scrollTop = highlightContainer.scrollHeight;
    await wait(1000);
    
    if (highlightContainer.scrollHeight > initialHeight) {
      return true; // More content loaded
    }
  }
  
  return false;
}

async function processBook(bookElement, bookInfo) {
  console.log(`Processing book: ${bookInfo.title} by ${bookInfo.author}`);
  
  const clicked = await clickBook(bookElement);
  if (!clicked) {
    console.error('Failed to click book');
    return [];
  }
  
  const highlights = [];
  let hasMoreContent = true;
  let paginationAttempts = 0;
  const maxPaginationAttempts = 50; // Prevent infinite loops
  
  while (hasMoreContent && paginationAttempts < maxPaginationAttempts) {
    const newHighlights = await extractHighlights();
    highlights.push(...newHighlights);
    
    hasMoreContent = await handlePagination();
    paginationAttempts++;
    
    if (hasMoreContent) {
      await wait(randomDelay(CONFIG.DELAY_MIN, CONFIG.DELAY_MAX));
    }
  }
  
  // Deduplicate highlights by text content
  const uniqueHighlights = highlights.filter((highlight, index, self) => 
    index === self.findIndex(h => h.text === highlight.text)
  );
  
  console.log(`Found ${uniqueHighlights.length} unique highlights for ${bookInfo.title}`);
  return uniqueHighlights.map(highlight => ({
    ...highlight,
    title: bookInfo.title,
    author: bookInfo.author,
    hash: generateHash(bookInfo.title, bookInfo.author, highlight.text, highlight.location),
  }));
}

async function sendChunk(chunk) {
  try {
    console.log(`Sending chunk of ${chunk.length} highlights`);
    console.log('Sending to: http://localhost:3000/api/import');
    
    const response = await fetch('http://localhost:3000/api/import', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(chunk),
    });
    
    console.log('Response status:', response.status);
    console.log('Response headers:', response.headers);
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error('Response error:', errorText);
      throw new Error(`HTTP ${response.status}: ${response.statusText} - ${errorText}`);
    }
    
    const result = await response.json();
    console.log('Chunk sent successfully:', result);
    
    stats.chunksSent++;
    stats.highlightsScraped += chunk.length;
    
    return result;
  } catch (error) {
    console.error('Error sending chunk:', error);
    console.error('Error details:', {
      name: error.name,
      message: error.message,
      stack: error.stack
    });
    stats.errors++;
    throw error;
  }
}

async function startScraping() {
  if (isScraping) {
    console.log('Scraping already in progress');
    return;
  }
  
  isScraping = true;
  stats = { booksProcessed: 0, highlightsScraped: 0, chunksSent: 0, errors: 0 };
  
  try {
    console.log('Starting Kindle notebook scraping...');
    console.log('Current page URL:', window.location.href);
    console.log('Page title:', document.title);
    
    // Check if user is logged in
    const isLoggedIn = await checkIfLoggedIn();
    console.log('Is logged in result:', isLoggedIn);
    
    if (!isLoggedIn) {
      console.log('User not detected as logged in, sending NOT_LOGGED_IN message');
      chrome.runtime.sendMessage({ type: 'NOT_LOGGED_IN' });
      return;
    }
    
    console.log('User appears to be logged in, continuing with scraping...');
    
    // Wait for page to load
    const pageLoaded = await waitForPageLoad();
    if (!pageLoaded) {
      chrome.runtime.sendMessage({ type: 'SELECTOR_FAILURE', data: { selector: 'notebook-container' } });
      return;
    }
    
    // Discover books
    const books = await discoverBooks();
    if (books.length === 0) {
      chrome.runtime.sendMessage({ type: 'NO_BOOKS_FOUND' });
      return;
    }
    
    console.log(`Found ${books.length} books to process`);
    
    let allHighlights = [];
    
    // Process each book
    for (const bookElement of books) {
      try {
        const bookInfo = await extractBookInfo(bookElement);
        const highlights = await processBook(bookElement, bookInfo);
        allHighlights.push(...highlights);
        
        stats.booksProcessed++;
        
        // Send progress update
        chrome.runtime.sendMessage({
          type: 'SYNC_PROGRESS',
          data: { ...stats }
        });
        
        // Send chunks if we have enough highlights
        while (allHighlights.length >= CONFIG.CHUNK_SIZE) {
          const chunk = allHighlights.splice(0, CONFIG.CHUNK_SIZE);
          await sendChunk(chunk);
          await wait(randomDelay(CONFIG.POST_DELAY_MIN, CONFIG.POST_DELAY_MAX));
        }
        
      } catch (error) {
        console.error('Error processing book:', error);
        stats.errors++;
      }
    }
    
    // Send any remaining highlights
    if (allHighlights.length > 0) {
      await sendChunk(allHighlights);
    }
    
    console.log('Scraping completed successfully');
    chrome.runtime.sendMessage({
      type: 'SYNC_COMPLETE',
      data: { totalHighlightsScraped: stats.highlightsScraped }
    });
    
  } catch (error) {
    console.error('Scraping failed:', error);
    chrome.runtime.sendMessage({
      type: 'SYNC_ERROR',
      data: { error: error.message }
    });
  } finally {
    isScraping = false;
  }
}

// Listen for messages from popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('Content script received message:', message);
  
  if (message.action === 'START_SYNC') {
    startScraping();
  }
  
  sendResponse({ received: true });
});

// Initialize
console.log('James Reads content script initialized');
