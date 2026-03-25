/**
 * Content filtering for user-generated content
 * Checks for profanity, spam patterns, and other problematic content
 */

// Common profanity and offensive words (lowercase)
// This is a basic list - extend as needed
const BLOCKED_WORDS = new Set([
	// Profanity
	'fuck', 'fucking', 'fucker', 'fucked', 'fucks',
	'shit', 'shits', 'shitting', 'shitty',
	'cunt', 'cunts',
	'bitch', 'bitches', 'bitching',
	'ass', 'asshole', 'assholes', 'arse', 'arsehole',
	'bastard', 'bastards',
	'damn', 'damned',
	'dick', 'dicks', 'dickhead',
	'piss', 'pissed', 'pissing',
	'cock', 'cocks',
	'twat', 'twats',
	'wanker', 'wankers',
	'bollocks',
	// Slurs and hate speech
	'nigger', 'nigga', 'niggers',
	'faggot', 'faggots', 'fag', 'fags',
	'retard', 'retarded', 'retards',
	'spastic', 'spaz',
	'tranny',
	// Threats
	'kill', 'killing', 'murder',
]);

// Patterns that might indicate spam or abuse
const SPAM_PATTERNS = [
	/(.)\1{4,}/i,                          // Repeated characters (5+): "aaaaa"
	/\b(buy|sell|discount|offer|free|click|subscribe)\b/i,  // Common spam words
	/(https?:\/\/|www\.)[^\s]+/gi,         // URLs (might want to allow some)
	/[A-Z]{10,}/,                          // Excessive caps (10+ consecutive)
	/(.{1,3})\1{5,}/,                      // Repeated short patterns
];

// Leet speak substitutions for bypassing filters
const LEET_MAP: Record<string, string> = {
	'0': 'o',
	'1': 'i',
	'3': 'e',
	'4': 'a',
	'5': 's',
	'7': 't',
	'8': 'b',
	'@': 'a',
	'$': 's',
	'!': 'i',
};

export interface ContentFilterResult {
	isValid: boolean;
	reason?: string;
	flaggedWords?: string[];
}

/**
 * Normalize text for comparison (handle leet speak, spaces, etc.)
 */
function normalizeText(text: string): string {
	let normalized = text.toLowerCase();

	// Replace leet speak
	for (const [leet, letter] of Object.entries(LEET_MAP)) {
		normalized = normalized.replace(new RegExp(leet.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), letter);
	}

	// Remove non-alphanumeric except spaces
	normalized = normalized.replace(/[^a-z0-9\s]/g, '');

	return normalized;
}

/**
 * Check if text contains blocked words
 */
function checkBlockedWords(text: string): string[] {
	const normalized = normalizeText(text);
	const words = normalized.split(/\s+/);
	const flagged: string[] = [];

	for (const word of words) {
		if (BLOCKED_WORDS.has(word)) {
			flagged.push(word);
		}
	}

	// Also check for words embedded in larger strings (no spaces)
	for (const blockedWord of BLOCKED_WORDS) {
		if (blockedWord.length >= 4 && normalized.includes(blockedWord)) {
			if (!flagged.includes(blockedWord)) {
				flagged.push(blockedWord);
			}
		}
	}

	return flagged;
}

/**
 * Check for spam patterns
 */
function checkSpamPatterns(text: string): string | null {
	for (const pattern of SPAM_PATTERNS) {
		if (pattern.test(text)) {
			if (pattern.source.includes('https?')) {
				return 'URLs are not allowed in comments';
			}
			if (pattern.source.includes('A-Z')) {
				return 'Please avoid excessive capital letters';
			}
			if (pattern.source.includes('\\1{4,}') || pattern.source.includes('\\1{5,}')) {
				return 'Please avoid repeated characters or patterns';
			}
			if (pattern.source.includes('buy|sell')) {
				return 'This looks like spam';
			}
		}
	}
	return null;
}

/**
 * Check content length and structure
 */
function checkContentStructure(text: string): string | null {
	const trimmed = text.trim();

	if (trimmed.length < 2) {
		return 'Comment is too short';
	}

	if (trimmed.length > 2000) {
		return 'Comment is too long (max 2000 characters)';
	}

	// Check if mostly non-alphanumeric (potential garbage)
	const alphanumeric = trimmed.replace(/[^a-zA-Z0-9]/g, '');
	if (alphanumeric.length < trimmed.length * 0.3 && trimmed.length > 10) {
		return 'Comment contains too many special characters';
	}

	// Check for excessive newlines
	const newlines = (trimmed.match(/\n/g) || []).length;
	if (newlines > 20) {
		return 'Comment contains too many line breaks';
	}

	return null;
}

/**
 * Main content filter function
 * Returns validation result with reason if invalid
 */
export function filterContent(content: string): ContentFilterResult {
	// Check structure first
	const structureError = checkContentStructure(content);
	if (structureError) {
		return { isValid: false, reason: structureError };
	}

	// Check for blocked words
	const flaggedWords = checkBlockedWords(content);
	if (flaggedWords.length > 0) {
		return {
			isValid: false,
			reason: 'Comment contains inappropriate language',
			flaggedWords
		};
	}

	// Check for spam patterns
	const spamError = checkSpamPatterns(content);
	if (spamError) {
		return { isValid: false, reason: spamError };
	}

	return { isValid: true };
}

/**
 * Sanitize content for safe storage
 * Note: Svelte automatically escapes HTML on render, but we sanitize anyway
 */
export function sanitizeContent(content: string): string {
	return content
		.trim()
		// Normalize whitespace (but preserve single newlines)
		.replace(/[ \t]+/g, ' ')
		.replace(/\n{3,}/g, '\n\n')
		// Remove zero-width characters
		.replace(/[\u200B-\u200D\uFEFF]/g, '')
		// Remove control characters except newline and tab
		.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
}
