import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { supabase } from '@/lib/supabase';

// Validation schema
const NotesRequestSchema = z.object({
  markdown: z.string().optional(),
});

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const bookId = params.id;
    
    if (!bookId || typeof bookId !== 'string') {
      return NextResponse.json(
        { error: 'Invalid book ID' },
        { status: 400 }
      );
    }
    
    // Get notes for the book
    const { data: notes, error } = await supabase
      .from('notes')
      .select('markdown, updated_at')
      .eq('book_id', bookId)
      .single();
    
    if (error) {
      if (error.code === 'PGRST116') {
        // No notes found, return empty string
        return NextResponse.json({
          markdown: '',
          updated_at: null
        });
      }
      
      console.error('Error fetching notes:', error);
      return NextResponse.json(
        { error: 'Failed to fetch notes', message: error.message },
        { status: 500 }
      );
    }
    
    return NextResponse.json({
      markdown: notes?.markdown || '',
      updated_at: notes?.updated_at || null
    });
    
  } catch (error) {
    console.error('Notes GET API error:', error);
    return NextResponse.json(
      { error: 'Internal server error', message: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const bookId = params.id;
    
    if (!bookId || typeof bookId !== 'string') {
      return NextResponse.json(
        { error: 'Invalid book ID' },
        { status: 400 }
      );
    }
    
    const body = await request.json();
    const parseResult = NotesRequestSchema.safeParse(body);
    
    if (!parseResult.success) {
      return NextResponse.json(
        { error: 'Invalid request body', details: parseResult.error.issues },
        { status: 400 }
      );
    }
    
    const { markdown = '' } = parseResult.data;
    
    // Upsert notes (insert or update)
    const { data: notes, error } = await supabase
      .from('notes')
      .upsert({
        book_id: bookId,
        markdown: markdown,
        updated_at: new Date().toISOString(),
      })
      .select('updated_at')
      .single();
    
    if (error) {
      console.error('Error saving notes:', error);
      return NextResponse.json(
        { error: 'Failed to save notes', message: error.message },
        { status: 500 }
      );
    }
    
    return NextResponse.json({
      success: true,
      updated_at: notes.updated_at
    });
    
  } catch (error) {
    console.error('Notes PUT API error:', error);
    return NextResponse.json(
      { error: 'Internal server error', message: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

// Handle CORS for extension
export async function OPTIONS() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, PUT, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}
