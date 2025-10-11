'use client';

import { useState, useEffect, useCallback } from 'react';

interface BookNotesProps {
  bookId: string;
}

interface NotesData {
  markdown: string;
  updated_at: string | null;
}

export default function BookNotes({ bookId }: BookNotesProps) {
  const [markdown, setMarkdown] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error' | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Debounce timer
  const [debounceTimer, setDebounceTimer] = useState<NodeJS.Timeout | null>(null);

  // Load initial notes
  useEffect(() => {
    const loadNotes = async () => {
      try {
        const response = await fetch(`/api/books/${bookId}/notes`);
        if (!response.ok) {
          throw new Error('Failed to load notes');
        }
        
        const data: NotesData = await response.json();
        setMarkdown(data.markdown || '');
        setError(null);
      } catch (err) {
        console.error('Error loading notes:', err);
        setError(err instanceof Error ? err.message : 'Failed to load notes');
      } finally {
        setIsLoading(false);
      }
    };

    loadNotes();
  }, [bookId]);

  // Auto-save function
  const saveNotes = useCallback(async (content: string) => {
    try {
      setIsSaving(true);
      setSaveStatus('saving');
      
      const response = await fetch(`/api/books/${bookId}/notes`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ markdown: content }),
      });

      if (!response.ok) {
        throw new Error('Failed to save notes');
      }

      setSaveStatus('saved');
      setError(null);
      
      // Clear saved status after 2 seconds
      setTimeout(() => setSaveStatus(null), 2000);
    } catch (err) {
      console.error('Error saving notes:', err);
      setError(err instanceof Error ? err.message : 'Failed to save notes');
      setSaveStatus('error');
    } finally {
      setIsSaving(false);
    }
  }, [bookId]);

  // Handle text changes with debouncing
  const handleTextChange = useCallback((value: string) => {
    setMarkdown(value);
    setError(null);

    // Clear existing timer
    if (debounceTimer) {
      clearTimeout(debounceTimer);
    }

    // Set new timer for auto-save (800ms delay)
    const newTimer = setTimeout(() => {
      if (value.trim() !== '') {
        saveNotes(value);
      }
    }, 800);

    setDebounceTimer(newTimer);
  }, [debounceTimer, saveNotes]);

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (debounceTimer) {
        clearTimeout(debounceTimer);
      }
    };
  }, [debounceTimer]);

  // Manual save function
  const handleManualSave = useCallback(() => {
    if (debounceTimer) {
      clearTimeout(debounceTimer);
    }
    saveNotes(markdown);
  }, [markdown, saveNotes, debounceTimer]);

  if (isLoading) {
    return (
      <div className="bg-white rounded-lg border border-gray-200 p-8">
        <div className="animate-pulse">
          <div className="h-4 bg-gray-200 rounded w-1/4 mb-4"></div>
          <div className="h-32 bg-gray-200 rounded"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg border border-gray-200">
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
        <h3 className="font-medium text-gray-900">Personal Notes</h3>
        
        {/* Save Status */}
        <div className="flex items-center space-x-2">
          {saveStatus === 'saving' && (
            <span className="text-xs text-blue-600 flex items-center">
              <svg className="animate-spin -ml-1 mr-1 h-3 w-3 text-blue-600" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              Saving...
            </span>
          )}
          
          {saveStatus === 'saved' && (
            <span className="text-xs text-green-600 flex items-center">
              <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
              Saved
            </span>
          )}
          
          {saveStatus === 'error' && (
            <span className="text-xs text-red-600 flex items-center">
              <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
              Error
            </span>
          )}
          
          {/* Manual save button */}
          <button
            onClick={handleManualSave}
            disabled={isSaving}
            className="text-xs text-blue-600 hover:text-blue-800 disabled:text-gray-400"
          >
            Save
          </button>
        </div>
      </div>
      
      {/* Textarea */}
      <div className="p-4">
        <textarea
          value={markdown}
          onChange={(e) => handleTextChange(e.target.value)}
          placeholder="Add your personal notes about this book..."
          className="w-full h-64 resize-none border-0 focus:ring-0 focus:outline-none text-gray-900 placeholder-gray-500"
          disabled={isSaving}
        />
        
        {/* Error message */}
        {error && (
          <div className="mt-2 text-sm text-red-600 bg-red-50 border border-red-200 rounded p-2">
            {error}
          </div>
        )}
        
        {/* Help text */}
        <div className="mt-2 text-xs text-gray-500">
          Notes are automatically saved as you type. Use Markdown for formatting.
        </div>
      </div>
    </div>
  );
}
