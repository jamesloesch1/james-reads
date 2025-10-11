import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { supabase } from '@/lib/supabase';
import { normalizeTitle, normalizeAuthor, generateHash } from '@/lib/normalization';

// Validation schema for import payload
const ImportHighlightSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  author: z.string().min(1, 'Author is required'),
  text: z.string().min(1, 'Text is required'),
  location: z.string().optional(),
  addedAtISO: z.string().optional(),
  hash: z.string().optional(), // Client hash is advisory only
});

const ImportPayloadSchema = z.array(ImportHighlightSchema);

// Configuration
const MAX_PAYLOAD_SIZE = 200; // Maximum highlights per request

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    // Validate payload
    const parseResult = ImportPayloadSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        { error: 'Invalid payload', details: parseResult.error.issues },
        { status: 400 }
      );
    }
    
    const highlights = parseResult.data;
    
    // Check payload size
    if (highlights.length > MAX_PAYLOAD_SIZE) {
      return NextResponse.json(
        { error: `Payload too large. Maximum ${MAX_PAYLOAD_SIZE} highlights per request.` },
        { status: 413 }
      );
    }
    
    console.log(`Processing ${highlights.length} highlights`);
    
    let insertedCount = 0;
    let skippedCount = 0;
    const errors: string[] = [];
    
    // Process each unique book first
    const uniqueBooks = new Map<string, { title: string; author: string; titleNorm: string; authorNorm: string }>();
    
    for (const highlight of highlights) {
      const titleNorm = normalizeTitle(highlight.title);
      const authorNorm = normalizeAuthor(highlight.author);
      const bookKey = `${titleNorm}|${authorNorm}`;
      
      if (!uniqueBooks.has(bookKey)) {
        uniqueBooks.set(bookKey, {
          title: highlight.title,
          author: highlight.author,
          titleNorm,
          authorNorm,
        });
      }
    }
    
    console.log(`Found ${uniqueBooks.size} unique books`);
    
    // Upsert books and get their IDs
    const bookIds = new Map<string, string>();
    
    for (const [bookKey, bookData] of uniqueBooks) {
      try {
        // Try to find existing book
        const { data: existingBook } = await supabase
          .from('books')
          .select('id')
          .eq('title_norm', bookData.titleNorm)
          .eq('author_norm', bookData.authorNorm)
          .single();
        
        if (existingBook) {
          bookIds.set(bookKey, existingBook.id);
          console.log(`Found existing book: ${bookData.title}`);
        } else {
          // Insert new book
          const { data: newBook, error: bookError } = await supabase
            .from('books')
            .insert({
              title: bookData.title,
              author: bookData.author,
              title_norm: bookData.titleNorm,
              author_norm: bookData.authorNorm,
            })
            .select('id')
            .single();
          
          if (bookError) {
            console.error('Error inserting book:', bookError);
            errors.push(`Failed to insert book "${bookData.title}": ${bookError.message}`);
            continue;
          }
          
          bookIds.set(bookKey, newBook.id);
          console.log(`Inserted new book: ${bookData.title}`);
        }
      } catch (error) {
        console.error('Error processing book:', error);
        errors.push(`Failed to process book "${bookData.title}": ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }
    
    // Process highlights
    for (const highlight of highlights) {
      try {
        const titleNorm = normalizeTitle(highlight.title);
        const authorNorm = normalizeAuthor(highlight.author);
        const bookKey = `${titleNorm}|${authorNorm}`;
        const bookId = bookIds.get(bookKey);
        
        if (!bookId) {
          console.warn(`No book ID found for: ${highlight.title}`);
          errors.push(`No book ID found for "${highlight.title}"`);
          continue;
        }
        
        // Generate server-side hash (authoritative)
        const serverHash = generateHash(
          highlight.title,
          highlight.author,
          highlight.text,
          highlight.location || ''
        );
        
        // Try to insert highlight (will skip if hash already exists due to unique constraint)
        const { error: highlightError } = await supabase
          .from('highlights')
          .insert({
            book_id: bookId,
            text: highlight.text,
            location: highlight.location || null,
            added_at: highlight.addedAtISO || null,
            hash: serverHash,
          });
        
        if (highlightError) {
          // Check if it's a duplicate (unique constraint violation)
          if (highlightError.code === '23505') {
            skippedCount++;
            console.log(`Skipped duplicate highlight: ${highlight.text.substring(0, 50)}...`);
          } else {
            console.error('Error inserting highlight:', highlightError);
            errors.push(`Failed to insert highlight: ${highlightError.message}`);
          }
        } else {
          insertedCount++;
          console.log(`Inserted highlight: ${highlight.text.substring(0, 50)}...`);
        }
      } catch (error) {
        console.error('Error processing highlight:', error);
        errors.push(`Failed to process highlight: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }
    
    const response = {
      insertedCount,
      skippedCount,
      errorCount: errors.length,
      errors: errors.length > 0 ? errors : undefined,
    };
    
    console.log('Import completed:', response);
    
    return NextResponse.json(response);
    
  } catch (error) {
    console.error('Import API error:', error);
    return NextResponse.json(
      { error: 'Internal server error', message: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

// Handle CORS for extension
export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*', // TODO: Restrict to extension origin in production
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}
