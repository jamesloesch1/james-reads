import Link from 'next/link';
import { supabase } from '@/lib/supabase';

export default async function LibraryPage() {
  let books = [];
  let error = null;

  try {
    // Fetch books with highlight counts
    const { data, error: fetchError } = await supabase
      .from('books')
      .select(`
        id,
        title,
        author,
        cover_url,
        created_at,
        highlights:highlights(count)
      `)
      .order('created_at', { ascending: false });

    if (fetchError) {
      console.error('Error fetching books:', fetchError);
      error = fetchError.message;
    } else {
      books = data || [];
    }
  } catch (err) {
    console.error('Unexpected error:', err);
    error = 'Failed to load books';
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Error Loading Library</h1>
          <p className="text-gray-600 mb-4">{error}</p>
          <p className="text-sm text-gray-500">
            Make sure your Supabase connection is configured correctly.
          </p>
        </div>
      </div>
    );
  }

  if (books.length === 0) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center max-w-md mx-auto px-4">
          <div className="text-6xl mb-6">📚</div>
          <h1 className="text-3xl font-bold text-gray-900 mb-4">Welcome to James Reads</h1>
          <p className="text-gray-600 mb-6">
            Your personal Kindle highlights library is empty. Install the browser extension 
            and sync your highlights to get started.
          </p>
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-left">
            <h3 className="font-semibold text-blue-900 mb-2">Getting Started:</h3>
            <ol className="text-sm text-blue-800 space-y-1">
              <li>1. Install the James Reads browser extension</li>
              <li>2. Go to your Kindle Notebook (read.amazon.com/notebook)</li>
              <li>3. Click "Start Sync" in the extension popup</li>
              <li>4. Your highlights will appear here!</li>
            </ol>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">My Library</h1>
          <p className="text-gray-600">
            {books.length} {books.length === 1 ? 'book' : 'books'} with highlights
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {books.map((book) => {
            const highlightCount = Array.isArray(book.highlights) ? book.highlights.length : 0;
            
            return (
              <Link
                key={book.id}
                href={`/book/${book.id}`}
                className="group bg-white rounded-lg shadow-sm border border-gray-200 hover:shadow-md transition-shadow duration-200 overflow-hidden"
              >
                <div className="aspect-[2/3] bg-gray-100 relative">
                  {book.cover_url ? (
                    <img
                      src={book.cover_url}
                      alt={`Cover of ${book.title}`}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-gray-400">
                      <div className="text-center">
                        <div className="text-4xl mb-2">📖</div>
                        <div className="text-xs">No cover</div>
                      </div>
                    </div>
                  )}
                  
                  {/* Highlight count badge */}
                  <div className="absolute top-2 right-2 bg-blue-600 text-white text-xs font-medium px-2 py-1 rounded-full">
                    {highlightCount} {highlightCount === 1 ? 'highlight' : 'highlights'}
                  </div>
                </div>
                
                <div className="p-4">
                  <h3 className="font-semibold text-gray-900 group-hover:text-blue-600 transition-colors line-clamp-2 mb-1">
                    {book.title}
                  </h3>
                  <p className="text-sm text-gray-600 line-clamp-1">
                    {book.author}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}