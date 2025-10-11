import Link from 'next/link';
import { notFound } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import BookNotes from './BookNotes';

interface BookDetailPageProps {
  params: { id: string };
}

export default async function BookDetailPage({ params }: BookDetailPageProps) {
  const bookId = params.id;

  // Fetch book details
  const { data: book, error: bookError } = await supabase
    .from('books')
    .select('*')
    .eq('id', bookId)
    .single();

  if (bookError || !book) {
    notFound();
  }

  // Fetch highlights
  const { data: highlights, error: highlightsError } = await supabase
    .from('highlights')
    .select('*')
    .eq('book_id', bookId)
    .order('added_at', { ascending: false });

  if (highlightsError) {
    console.error('Error fetching highlights:', highlightsError);
  }

  const highlightsList = highlights || [];

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <Link 
            href="/" 
            className="text-blue-600 hover:text-blue-800 text-sm font-medium mb-4 inline-block"
          >
            ← Back to Library
          </Link>
          
          <div className="flex flex-col lg:flex-row gap-8">
            {/* Book Cover */}
            <div className="flex-shrink-0">
              <div className="w-48 h-72 bg-gray-100 rounded-lg shadow-sm border border-gray-200 overflow-hidden">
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
                      <div className="text-sm">No cover</div>
                    </div>
                  </div>
                )}
              </div>
            </div>
            
            {/* Book Info */}
            <div className="flex-1">
              <h1 className="text-3xl font-bold text-gray-900 mb-2">{book.title}</h1>
              <p className="text-xl text-gray-600 mb-4">by {book.author}</p>
              
              <div className="bg-white rounded-lg border border-gray-200 p-4 mb-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="font-medium text-gray-900">Highlights:</span>
                    <span className="ml-2 text-gray-600">{highlightsList.length}</span>
                  </div>
                  <div>
                    <span className="font-medium text-gray-900">Added:</span>
                    <span className="ml-2 text-gray-600">
                      {new Date(book.created_at).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              </div>
              
              {/* Kindle Notebook Link */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h3 className="font-semibold text-blue-900 mb-2">💡 Need to sync more highlights?</h3>
                <p className="text-sm text-blue-800 mb-3">
                  Use the James Reads browser extension to sync your latest Kindle highlights.
                </p>
                <a
                  href="https://read.amazon.com/notebook"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center text-sm font-medium text-blue-600 hover:text-blue-800"
                >
                  Open Kindle Notebook →
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Highlights */}
          <div>
            <h2 className="text-2xl font-bold text-gray-900 mb-6">
              Highlights ({highlightsList.length})
            </h2>
            
            {highlightsList.length === 0 ? (
              <div className="bg-white rounded-lg border border-gray-200 p-8 text-center">
                <div className="text-4xl mb-4">💡</div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">No highlights yet</h3>
                <p className="text-gray-600">
                  Use the browser extension to sync your Kindle highlights for this book.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {highlightsList.map((highlight) => (
                  <div
                    key={highlight.id}
                    className="bg-white rounded-lg border border-gray-200 p-4 hover:shadow-sm transition-shadow"
                  >
                    <blockquote className="text-gray-900 mb-3 italic">
                      "{highlight.text}"
                    </blockquote>
                    
                    {(highlight.location || highlight.added_at) && (
                      <div className="flex items-center justify-between text-sm text-gray-500">
                        {highlight.location && (
                          <span className="bg-gray-100 px-2 py-1 rounded text-xs">
                            📍 {highlight.location}
                          </span>
                        )}
                        {highlight.added_at && (
                          <span>
                            {new Date(highlight.added_at).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
          
          {/* Notes */}
          <div>
            <h2 className="text-2xl font-bold text-gray-900 mb-6">My Notes</h2>
            <BookNotes bookId={bookId} />
          </div>
        </div>
      </div>
    </div>
  );
}
