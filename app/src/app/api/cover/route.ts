import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { supabase } from '@/lib/supabase';
import { cleanForExternalLookup } from '@/lib/normalization';

// Validation schema
const CoverRequestSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  author: z.string().min(1, 'Author is required'),
  bookId: z.string().uuid('Invalid book ID'),
});

// In-memory cache to prevent duplicate requests
const pendingRequests = new Map<string, Promise<string | null>>();

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const title = searchParams.get('title');
    const author = searchParams.get('author');
    const bookId = searchParams.get('bookId');
    
    // Validate parameters
    const parseResult = CoverRequestSchema.safeParse({ title, author, bookId });
    if (!parseResult.success) {
      return NextResponse.json(
        { error: 'Invalid parameters', details: parseResult.error.issues },
        { status: 400 }
      );
    }
    
    const { title: validTitle, author: validAuthor, bookId: validBookId } = parseResult.data;
    
    // Check if book already has a cover
    const { data: book } = await supabase
      .from('books')
      .select('cover_url')
      .eq('id', validBookId)
      .single();
    
    if (book?.cover_url) {
      return NextResponse.json({
        coverUrl: book.cover_url,
        source: 'cached'
      });
    }
    
    // Check if there's already a pending request for this book
    const requestKey = validBookId;
    if (pendingRequests.has(requestKey)) {
      const coverUrl = await pendingRequests.get(requestKey);
      return NextResponse.json({
        coverUrl,
        source: coverUrl ? 'cached_request' : 'not_found'
      });
    }
    
    // Start cover fetch request
    const coverPromise = fetchCoverFromGoogleBooks(validTitle, validAuthor);
    pendingRequests.set(requestKey, coverPromise);
    
    try {
      const coverUrl = await coverPromise;
      
      if (coverUrl) {
        // Update book with cover URL
        await supabase
          .from('books')
          .update({ cover_url: coverUrl })
          .eq('id', validBookId);
        
        return NextResponse.json({
          coverUrl,
          source: 'google_books'
        });
      } else {
        return NextResponse.json({
          coverUrl: null,
          source: 'not_found'
        });
      }
    } finally {
      // Clean up pending request
      pendingRequests.delete(requestKey);
    }
    
  } catch (error) {
    console.error('Cover API error:', error);
    return NextResponse.json(
      { error: 'Internal server error', message: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

async function fetchCoverFromGoogleBooks(title: string, author: string): Promise<string | null> {
  try {
    const cleanedTitle = cleanForExternalLookup(title);
    const cleanedAuthor = cleanForExternalLookup(author);
    
    // Build search query
    const query = `intitle:"${cleanedTitle}" inauthor:"${cleanedAuthor}"`;
    const encodedQuery = encodeURIComponent(query);
    
    // Google Books API endpoint
    const apiUrl = `https://www.googleapis.com/books/v1/volumes?q=${encodedQuery}&maxResults=1`;
    
    console.log(`Fetching cover for: ${cleanedTitle} by ${cleanedAuthor}`);
    
    const response = await fetch(apiUrl, {
      headers: {
        'User-Agent': 'James-Reads/1.0 (Kindle Highlight Sync)',
      },
    });
    
    if (!response.ok) {
      console.warn(`Google Books API error: ${response.status}`);
      return null;
    }
    
    const data = await response.json();
    
    if (!data.items || data.items.length === 0) {
      console.log(`No books found for: ${cleanedTitle} by ${cleanedAuthor}`);
      return null;
    }
    
    const book = data.items[0];
    const volumeInfo = book.volumeInfo;
    
    // Try different cover image sizes (prefer larger ones)
    const coverUrl = volumeInfo.imageLinks?.extraLarge ||
                    volumeInfo.imageLinks?.large ||
                    volumeInfo.imageLinks?.medium ||
                    volumeInfo.imageLinks?.small ||
                    volumeInfo.imageLinks?.thumbnail;
    
    if (coverUrl) {
      console.log(`Found cover for: ${volumeInfo.title} by ${volumeInfo.authors?.join(', ')}`);
      return coverUrl;
    } else {
      console.log(`No cover image found for: ${volumeInfo.title}`);
      return null;
    }
    
  } catch (error) {
    console.error('Error fetching cover from Google Books:', error);
    return null;
  }
}

// Handle CORS for extension
export async function OPTIONS() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}
