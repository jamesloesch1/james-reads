import { createHash } from 'crypto';

/**
 * Normalize text by trimming, collapsing whitespace, and converting to lowercase
 */
export function normalizeText(text: string): string {
  if (!text) return '';
  return text.trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * Normalize book title by removing series markers and subtitles
 */
export function normalizeTitle(title: string): string {
  if (!title) return '';
  
  let normalized = normalizeText(title);
  
  // Remove common subtitle patterns
  const subtitlePatterns = [
    /:\s*a novel$/i,
    /:\s*essays$/i,
    /:\s*.*$/i, // Everything after first colon
    /-\s*.*$/i, // Everything after first dash
  ];
  
  for (const pattern of subtitlePatterns) {
    normalized = normalized.replace(pattern, '');
  }
  
  // Remove series markers
  const seriesPatterns = [
    /\s*\(book\s+\d+\)$/i,
    /\s*\[#\d+\]$/i,
    /\s*#\d+$/i,
  ];
  
  for (const pattern of seriesPatterns) {
    normalized = normalized.replace(pattern, '');
  }
  
  return normalized.trim();
}

/**
 * Normalize author name by removing role suffixes
 */
export function normalizeAuthor(author: string): string {
  if (!author) return '';
  
  let normalized = normalizeText(author);
  
  // Remove role suffixes
  const rolePatterns = [
    /\s*\(editor\)$/i,
    /\s*\(translator\)$/i,
    /\s*\(illustrator\)$/i,
    /\s*\(compiler\)$/i,
  ];
  
  for (const pattern of rolePatterns) {
    normalized = normalized.replace(pattern, '');
  }
  
  return normalized.trim();
}

/**
 * Normalize highlight text for hashing
 */
export function normalizeHighlightText(text: string): string {
  if (!text) return '';
  
  let normalized = text.trim().replace(/\s+/g, ' ');
  
  // Normalize quotes and apostrophes
  normalized = normalized
    .replace(/[""]/g, '"')
    .replace(/['']/g, "'")
    .replace(/…/g, '...');
  
  // Convert to NFC (Unicode normalization)
  try {
    normalized = normalized.normalize('NFC');
  } catch (error) {
    // Fallback if normalization fails
    console.warn('Unicode normalization failed:', error);
  }
  
  return normalized;
}

/**
 * Normalize location text
 */
export function normalizeLocation(location: string): string {
  if (!location) return '';
  return location.trim().replace(/\s+/g, ' ');
}

/**
 * Generate a cryptographic hash for deduplication
 */
export function generateHash(title: string, author: string, text: string, location: string = ''): string {
  const titleNorm = normalizeTitle(title);
  const authorNorm = normalizeAuthor(author);
  const textNorm = normalizeHighlightText(text);
  const locationNorm = normalizeLocation(location);
  
  const hashInput = `${titleNorm}|${authorNorm}|${textNorm}|${locationNorm}`;
  
  return createHash('sha256').update(hashInput).digest('hex');
}

/**
 * Clean title and author for external API lookups (Google Books)
 */
export function cleanForExternalLookup(text: string): string {
  if (!text) return '';
  
  let cleaned = text.trim();
  
  // Remove common subtitles for better search results
  const subtitlePatterns = [
    /:\s*a novel$/i,
    /:\s*essays$/i,
    /:\s*.*$/i, // Everything after first colon
    /-\s*.*$/i, // Everything after first dash
  ];
  
  for (const pattern of subtitlePatterns) {
    cleaned = cleaned.replace(pattern, '');
  }
  
  // Remove series labels
  const seriesPatterns = [
    /\s*\(book\s+\d+\)$/i,
    /\s*\[#\d+\]$/i,
    /\s*#\d+$/i,
  ];
  
  for (const pattern of seriesPatterns) {
    cleaned = cleaned.replace(pattern, '');
  }
  
  return cleaned.trim();
}
