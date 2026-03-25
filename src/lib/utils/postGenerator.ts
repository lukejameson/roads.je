import type { OfficialClosure, UserClosure } from '$lib/types';
import { CLOSURE_TYPE_LABELS, SEVERITY_LABELS } from '$lib/types';

export type PostFormat = 'plain' | 'social';

export interface SelectedClosure {
	closure: OfficialClosure | UserClosure;
	type: 'official' | 'user';
}

export interface GeneratedPost {
	text: string;
	characterCount: number;
	closureCount: number;
}

// Emoji mappings for social format
const TYPE_EMOJIS: Record<string, string> = {
	// Official types
	'road closure': '🚫',
	'road closed': '🚫',
	'closure': '🚫',
	'diversion': '↪️',
	'one way': '➡️',
	'portable signals': '🚦',
	'stop/go': '🚦',
	'lanes reduced': '🔀',
	// User types
	'accident': '🚨',
	'tree_down': '🌳',
	'flooding': '🌊',
	'event': '🎉',
	'roadworks': '🚧',
	'other': '⚠️'
};

function getTypeEmoji(type: string): string {
	const lowerType = type.toLowerCase();
	for (const [key, emoji] of Object.entries(TYPE_EMOJIS)) {
		if (lowerType.includes(key)) {
			return emoji;
		}
	}
	return '⚠️';
}

function formatDate(date: Date | string | null): string {
	if (!date) return '';
	const d = typeof date === 'string' ? new Date(date) : date;
	return d.toLocaleDateString('en-GB', {
		day: 'numeric',
		month: 'short'
	});
}

function formatDateRange(start: Date | string | null, end: Date | string | null): string {
	const startStr = formatDate(start);
	const endStr = formatDate(end);

	if (startStr && endStr) {
		return `${startStr} - ${endStr}`;
	} else if (startStr) {
		return `From ${startStr}`;
	} else if (endStr) {
		return `Until ${endStr}`;
	}
	return '';
}

function formatOfficialClosure(closure: OfficialClosure, format: PostFormat): string {
	const location = closure.location || 'Unknown location';
	const type = closure.type || 'Road works';
	const dates = formatDateRange(closure.startDate, closure.endDate);
	const timing = closure.timing || '';

	if (format === 'social') {
		let line = `📍 ${location}\n`;
		line += `${getTypeEmoji(type)} ${type}`;
		if (dates) line += `\n📅 ${dates}`;
		if (timing && timing !== '24/7') line += ` (${timing})`;
		return line;
	} else {
		let line = `- ${location}: ${type}`;
		if (dates) line += `\n  ${dates}`;
		if (timing && timing !== '24/7') line += ` (${timing})`;
		return line;
	}
}

function formatUserClosure(closure: UserClosure, format: PostFormat): string {
	const location = closure.locationName || 'Unknown location';
	const type = CLOSURE_TYPE_LABELS[closure.type] || closure.type;
	const severity = SEVERITY_LABELS[closure.severity] || closure.severity;
	const dates = formatDateRange(closure.startTime, closure.endTime);

	if (format === 'social') {
		let line = `📍 ${location}\n`;
		line += `${getTypeEmoji(closure.type)} ${type}`;
		if (severity) line += ` (${severity})`;
		if (dates) line += `\n📅 ${dates}`;
		return line;
	} else {
		let line = `- ${location}: ${type}`;
		if (severity) line += ` (${severity})`;
		if (dates) line += `\n  ${dates}`;
		return line;
	}
}

export function generatePost(
	closures: SelectedClosure[],
	format: PostFormat
): GeneratedPost {
	if (closures.length === 0) {
		return {
			text: '',
			characterCount: 0,
			closureCount: 0
		};
	}

	const today = new Date().toLocaleDateString('en-GB', {
		day: 'numeric',
		month: 'short',
		year: 'numeric'
	});

	let lines: string[] = [];

	if (format === 'social') {
		lines.push(`Heads up 🚧\n`);

		closures.forEach((item, index) => {
			if (item.type === 'official') {
				lines.push(formatOfficialClosure(item.closure as OfficialClosure, format));
			} else {
				lines.push(formatUserClosure(item.closure as UserClosure, format));
			}
			if (index < closures.length - 1) {
				lines.push(''); // blank line between closures
			}
		});

		lines.push('\n🚗 Please consider alternative routes if you can.');
		lines.push('📲 Check roads.je for live updates!');
		lines.push('\n#Jersey #RoadClosure #TrafficUpdate');
	} else {
		lines.push(`Heads up - Road Update\n`);

		closures.forEach(item => {
			if (item.type === 'official') {
				lines.push(formatOfficialClosure(item.closure as OfficialClosure, format));
			} else {
				lines.push(formatUserClosure(item.closure as UserClosure, format));
			}
		});

		lines.push('\nPlease consider alternative routes if possible.');
		lines.push('Check roads.je for live updates.');
	}

	const text = lines.join('\n');

	return {
		text,
		characterCount: text.length,
		closureCount: closures.length
	};
}
