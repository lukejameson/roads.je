/**
 * Centralized date and time formatting utilities
 * Uses UK (en-GB) locale for consistency across the application
 */

/**
 * Format a date as full date with time
 * Example: "22 Jan 2024, 14:30"
 */
export function formatDate(date: Date | string | null): string {
	if (!date) return 'Never';
	const d = typeof date === 'string' ? new Date(date) : date;
	return d.toLocaleDateString('en-GB', {
		day: 'numeric',
		month: 'short',
		year: 'numeric',
		hour: '2-digit',
		minute: '2-digit'
	});
}

/**
 * Format just the date portion (no time)
 * Example: "Mon, 22 Jan 2024"
 */
export function formatDateOnly(date: Date | string | null): string {
	if (!date) return 'N/A';
	const d = typeof date === 'string' ? new Date(date) : date;
	return d.toLocaleDateString('en-GB', {
		weekday: 'short',
		day: 'numeric',
		month: 'short',
		year: 'numeric'
	});
}

/**
 * Format just the time portion (no date)
 * Example: "14:30"
 */
export function formatTimeOnly(date: Date | string | null): string {
	if (!date) return 'N/A';
	const d = typeof date === 'string' ? new Date(date) : date;
	return d.toLocaleTimeString('en-GB', {
		hour: '2-digit',
		minute: '2-digit'
	});
}

/**
 * Format date and time in a readable format
 * Example: "Mon, 22 Jan 2024 at 14:30"
 */
export function formatDateTime(date: Date | string | null): string {
	if (!date) return 'N/A';
	return `${formatDateOnly(date)} at ${formatTimeOnly(date)}`;
}

/**
 * Convert ISO date (YYYY-MM-DD) to UK format (DD/MM/YYYY)
 * Example: "2024-01-22" -> "22/01/2024"
 */
export function toUKFormat(dateStr: string | null): string {
	if (!dateStr) return '';
	const [year, month, day] = dateStr.split('-');
	return `${day}/${month}/${year}`;
}

/**
 * Convert UK format (DD/MM/YYYY) to ISO date (YYYY-MM-DD)
 * Example: "22/01/2024" -> "2024-01-22"
 * Returns null if format is invalid
 */
export function fromUKFormat(dateStr: string): string | null {
	const match = dateStr.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
	if (!match) return null;
	const [, day, month, year] = match;
	return `${year}-${month}-${day}`;
}
