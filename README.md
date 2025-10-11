# James Reads - Kindle Highlight Dashboard

A personal Kindle highlights dashboard that automatically imports highlights from your Amazon Kindle Notebook and provides a beautiful interface to review and annotate your reading.

## 🚀 Features

- **Automatic Import**: Chrome extension scrapes your Kindle Notebook while you're logged in
- **Book Organization**: Highlights grouped by book with cover art via Google Books API
- **Personal Notes**: Markdown notes section for each book with autosave
- **Beautiful UI**: Clean, responsive interface built with Next.js and Tailwind CSS
- **Deduplication**: Smart deduplication prevents duplicate highlights

## 🏗️ Architecture

- **Frontend**: Next.js 15 with App Router, TypeScript, Tailwind CSS
- **Backend**: Next.js API routes with Supabase (PostgreSQL)
- **Extension**: Chrome Manifest V3 extension with content scripts
- **Database**: Supabase with tables for books, highlights, and notes

## 📁 Project Structure

```
james-reads/
├── app/                    # Next.js web application
│   ├── src/
│   │   ├── app/           # App router pages and API routes
│   │   └── lib/           # Utilities and Supabase client
│   └── package.json
├── extension/             # Chrome browser extension
│   ├── manifest.json      # Extension manifest
│   ├── popup.html/js      # Extension popup UI
│   ├── content.js         # Content script for scraping
│   └── worker.js          # Background service worker
└── README.md
```

## 🛠️ Setup & Installation

### Prerequisites

- Node.js 18+ and npm
- Chrome or Edge browser
- Supabase account (free tier works)

### 1. Database Setup (Supabase)

1. Create a new Supabase project at [supabase.com](https://supabase.com)
2. In the SQL Editor, run the following to create tables:

```sql
-- Books table
CREATE TABLE books (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  author TEXT NOT NULL,
  title_norm TEXT NOT NULL,
  author_norm TEXT NOT NULL,
  cover_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(title_norm, author_norm)
);

-- Highlights table
CREATE TABLE highlights (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id UUID NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  location TEXT,
  added_at TIMESTAMPTZ,
  hash TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Notes table
CREATE TABLE notes (
  book_id UUID PRIMARY KEY REFERENCES books(id) ON DELETE CASCADE,
  markdown TEXT DEFAULT '',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX idx_highlights_book_id ON highlights(book_id);
CREATE INDEX idx_highlights_hash ON highlights(hash);
CREATE INDEX idx_books_normalized ON books(title_norm, author_norm);
```

3. In Settings → API, copy your Project URL and Service Role key
4. For MVP, disable Row Level Security (RLS) on all tables

### 2. Web Application Setup

1. Navigate to the app directory:
   ```bash
   cd app
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Create environment file:
   ```bash
   cp .env.example .env.local
   ```

4. Add your Supabase credentials to `.env.local`:
   ```env
   SUPABASE_URL=your_supabase_project_url
   SUPABASE_SERVICE_ROLE=your_supabase_service_role_key
   ```

5. Start the development server:
   ```bash
   npm run dev
   ```

The app will be available at [http://localhost:3000](http://localhost:3000)

### 3. Browser Extension Setup

1. Open Chrome/Edge and navigate to `chrome://extensions/`
2. Enable "Developer mode" in the top right
3. Click "Load unpacked" and select the `extension/` directory
4. The extension icon should appear in your browser toolbar

## 📖 Usage

### First Time Setup

1. **Install Extension**: Load the unpacked extension in Chrome
2. **Go to Kindle Notebook**: Click the extension icon and select "Open Kindle Notebook"
3. **Log In**: Log into your Amazon account if prompted
4. **Start Sync**: Click "Start Sync" in the extension popup
5. **Wait for Import**: Watch the progress as highlights are imported
6. **View Library**: Open [http://localhost:3000](http://localhost:3000) to see your library

### Daily Usage

- **Add New Highlights**: Use the extension to sync new highlights from Kindle
- **Review Highlights**: Browse your library and click on books to view highlights
- **Add Notes**: Use the notes section to add personal thoughts and annotations
- **Search & Organize**: Use the interface to find specific highlights and books

## 🔧 Development

### Running the Project

```bash
# Start the Next.js app
cd app
npm run dev

# The extension is already loaded in Chrome
# Make changes to extension files and reload the extension
```

### Key Files

- **Extension Popup**: `extension/popup.html` and `extension/popup.js`
- **Content Script**: `extension/content.js` (scrapes Kindle Notebook)
- **Background Worker**: `extension/worker.js` (handles API calls)
- **Import API**: `app/src/app/api/import/route.ts`
- **Library Page**: `app/src/app/page.tsx`
- **Book Detail**: `app/src/app/book/[id]/page.tsx`

### Database Schema

The app uses three main tables:

- **books**: Stores book metadata and normalized titles/authors for deduplication
- **highlights**: Stores individual highlights with unique hashes for deduplication
- **notes**: Stores personal notes for each book

## 🚨 Important Notes

### Privacy & Legal

- This extension only reads content from your Kindle Notebook while you're logged in
- No Amazon credentials are captured or stored
- All data is stored in your personal Supabase database
- Use at your own discretion regarding Amazon's Terms of Service

### Limitations (MVP)

- US Amazon accounts only
- English UI only
- No multi-region support
- No mobile app
- No authentication (single-user setup)

## 🐛 Troubleshooting

### Extension Issues

- **Extension not working**: Make sure you're on `read.amazon.com/notebook`
- **No books found**: Ensure you're logged into Amazon
- **Sync fails**: Check browser console for errors and try refreshing the page

### App Issues

- **Database errors**: Verify Supabase credentials in `.env.local`
- **Covers not loading**: Google Books API is free but may have rate limits
- **Notes not saving**: Check browser console and network tab for API errors

### Common Solutions

1. **Reload extension**: Go to `chrome://extensions/` and click reload
2. **Clear browser cache**: Hard refresh the Kindle Notebook page
3. **Check Supabase**: Verify your database tables exist and RLS is disabled
4. **Restart dev server**: Stop and restart `npm run dev`

## 📝 API Endpoints

- `GET /api/health` - Health check
- `POST /api/import` - Import highlights from extension
- `GET /api/cover` - Fetch book cover from Google Books
- `GET /api/books/[id]/notes` - Get notes for a book
- `PUT /api/books/[id]/notes` - Save notes for a book

## 🔮 Future Enhancements

- User authentication and multi-user support
- Search across highlights
- Export functionality (JSON, Markdown, CSV)
- Mobile app
- Advanced filtering and tagging
- Reading statistics and insights
- Integration with other reading platforms

## 📄 License

This project is for personal use. Please respect Amazon's Terms of Service when using the extension.

## 🤝 Contributing

This is a personal project, but feel free to fork and adapt for your own use!

---

**Happy Reading! 📚**
