import type { UserClosure, OfficialClosure } from '$lib/types';

const DEBUG_TIME_KEY = 'roads_debug_time';
const DEBUG_TIME_EXPIRY_KEY = 'roads_debug_time_expiry';
const DEBUG_TIME_EXPIRY_HOURS = 24; // Debug time expires after 24 hours

/**
 * Default end-of-working-day hour (24-hour format) used for closures with ambiguous end times
 * Configurable constant to account for different working day patterns
 */
export const DEFAULT_WORKING_DAY_END_HOUR = 18; // 6 PM

/**
 * Get the current time, or debug override time if set (and not expired)
 */
export function getCurrentTime(): Date {
	if (typeof window === 'undefined') {
		return new Date(); // Server-side: always use real time
	}

	const debugTimeStr = localStorage.getItem(DEBUG_TIME_KEY);
	const expiryStr = localStorage.getItem(DEBUG_TIME_EXPIRY_KEY);

	if (debugTimeStr && expiryStr) {
		const expiry = new Date(expiryStr);
		const now = new Date();

		// Check if expired
		if (now > expiry) {
			// Clean up expired debug time
			localStorage.removeItem(DEBUG_TIME_KEY);
			localStorage.removeItem(DEBUG_TIME_EXPIRY_KEY);
			console.log('Debug time expired and was cleared');
			return new Date();
		}

		const debugTime = new Date(debugTimeStr);
		if (!isNaN(debugTime.getTime())) {
			return debugTime;
		}
	}
	return new Date();
}

/**
 * Set a debug time override for testing (stored in localStorage with expiry)
 * Debug time will automatically expire after 24 hours to prevent confusion
 */
export function setDebugTime(date: Date | null): void {
	if (typeof window === 'undefined') return;

	if (date) {
		localStorage.setItem(DEBUG_TIME_KEY, date.toISOString());
		// Set expiry time (24 hours from now)
		const expiry = new Date();
		expiry.setHours(expiry.getHours() + DEBUG_TIME_EXPIRY_HOURS);
		localStorage.setItem(DEBUG_TIME_EXPIRY_KEY, expiry.toISOString());
		console.log(`Debug time set to ${date.toISOString()}, expires in ${DEBUG_TIME_EXPIRY_HOURS} hours`);
	} else {
		localStorage.removeItem(DEBUG_TIME_KEY);
		localStorage.removeItem(DEBUG_TIME_EXPIRY_KEY);
		console.log('Debug time cleared');
	}
}

/**
 * Get the current debug time if set, otherwise null
 */
export function getDebugTime(): Date | null {
	if (typeof window === 'undefined') return null;

	const debugTimeStr = localStorage.getItem(DEBUG_TIME_KEY);
	if (debugTimeStr) {
		const debugTime = new Date(debugTimeStr);
		if (!isNaN(debugTime.getTime())) {
			return debugTime;
		}
	}
	return null;
}

/**
 * Check if a closure is currently active based on its start/end times
 * and the current time (or debug override time)
 */
export function isActiveNow(closure: UserClosure | OfficialClosure): boolean {
	const now = getCurrentTime();

	// For official closures: check status field first
	if ('jobId' in closure) {
		// This is an official closure
		// If status is "Finished", it's not active (should be filtered out before this)
		if (closure.status && closure.status.toLowerCase() === 'finished') {
			return false;
		}
	}

	// For user closures: check status field
	if ('trustScore' in closure) {
		// This is a user closure
		if (closure.status !== 'active') {
			return false;
		}
	}

	// Get start and end times (handle both user and official closures)
	const start = 'startTime' in closure ? closure.startTime : closure.startDate;
	const end = 'endTime' in closure ? closure.endTime : closure.endDate;

	// If no start time, consider it active (shouldn't happen in practice)
	if (!start) {
		return true;
	}

	const startDate = new Date(start);

	// Not started yet
	if (startDate > now) {
		return false;
	}

	// If no end time, it's active (as long as it has started)
	if (!end) {
		return true;
	}

	const endDate = new Date(end);

	// Edge case: If start and end times are the same (or very close), this is likely a data quality issue
	// Common with official closures that have timing like "Btwn AM - PM Peak" but show "08:00 - 08:00"
	// In this case, if we're past the start time but the times are identical, assume it's active for the day
	const timeDifferenceMinutes = (endDate.getTime() - startDate.getTime()) / (1000 * 60);

	if (timeDifferenceMinutes <= 30) {
		// Times are the same or very close (within 30 minutes)
		// Check if there's a timing field that suggests it's actually a longer closure
		if ('timing' in closure && closure.timing) {
			const timing = closure.timing.toLowerCase();
			// If timing suggests multi-hour or peak-to-peak closure, treat as active all day
			if (timing.includes('btwn') || timing.includes('between') || timing.includes('peak') ||
			    timing.includes('am') || timing.includes('pm') || timing.includes('-')) {
				// Check if the end DATE (ignoring time) is today or in the future
				const startDateOnly = new Date(startDate);
				startDateOnly.setHours(0, 0, 0, 0);

				const endDateOnly = new Date(endDate);
				endDateOnly.setHours(0, 0, 0, 0);

				const nowDateOnly = new Date(now);
				nowDateOnly.setHours(0, 0, 0, 0);

				// If end date is in the future (beyond today), closure is still active
				if (endDateOnly > nowDateOnly) {
					return true;
				}

				// If end date is today, assume it's active until end of working day (6 PM)
				if (endDateOnly.getTime() === nowDateOnly.getTime()) {
					const endOfDay = new Date(startDate);
					endOfDay.setHours(DEFAULT_WORKING_DAY_END_HOUR, 0, 0, 0);

					// If current time is before assumed end of day, consider it active
					return now < endOfDay;
				}

				// End date is in the past
				return false;
			}
		}

		// For user closures or official without special timing, if times are the same,
		// treat as instant/point-in-time closure that's already ended if we're past the time
		if (endDate < now) {
			return false;
		}
		return true;
	}

	// Normal case: already ended
	if (endDate < now) {
		return false;
	}

	// Currently active (between start and end)
	return true;
}

/**
 * Get a human-readable description of when a closure is/was/will be active
 */
export function getTimeStatus(closure: UserClosure | OfficialClosure): {
	status: 'active' | 'finished' | 'upcoming';
	label: string;
	description: string;
} {
	const now = getCurrentTime();
	const start = 'startTime' in closure ? closure.startTime : closure.startDate;
	const end = 'endTime' in closure ? closure.endTime : closure.endDate;

	// Check if officially finished (for official closures)
	if ('jobId' in closure && closure.status && closure.status.toLowerCase() === 'finished') {
		return {
			status: 'finished',
			label: 'Finished',
			description: 'This closure has been marked as complete'
		};
	}

	// Check if user closure is resolved
	if ('trustScore' in closure && closure.status !== 'active') {
		return {
			status: 'finished',
			label: closure.status === 'resolved' ? 'Resolved' : 'Hidden',
			description: `This closure has been marked as ${closure.status}`
		};
	}

	if (!start) {
		return {
			status: 'active',
			label: 'Active Now',
			description: 'Currently active'
		};
	}

	const startDate = new Date(start);

	// Not started yet
	if (startDate > now) {
		const relativeTime = getRelativeTime(startDate, now);
		return {
			status: 'upcoming',
			label: 'Not Yet Active',
			description: `Starts ${relativeTime}`
		};
	}

	// If no end time, it's active
	if (!end) {
		const relativeTime = getRelativeTime(startDate, now);
		return {
			status: 'active',
			label: 'Active Now',
			description: `Started ${relativeTime}`
		};
	}

	const endDate = new Date(end);

	// Use isActiveNow to determine if closure is currently active (handles edge cases)
	const activeNow = isActiveNow(closure);

	if (!activeNow) {
		// Closure has ended
		// For edge case closures with same times and special timing, show working day end (6 PM)
		const timeDifferenceMinutes = (endDate.getTime() - startDate.getTime()) / (1000 * 60);
		if (timeDifferenceMinutes <= 30 && 'timing' in closure && closure.timing) {
			const timing = closure.timing.toLowerCase();
			if (timing.includes('btwn') || timing.includes('between') || timing.includes('peak') ||
			    timing.includes('am') || timing.includes('pm') || timing.includes('-')) {
				// Check if end date is today - if so, show 6 PM as end time
				const startDateOnly = new Date(startDate);
				startDateOnly.setHours(0, 0, 0, 0);
				const endDateOnly = new Date(endDate);
				endDateOnly.setHours(0, 0, 0, 0);
				const nowDateOnly = new Date(now);
				nowDateOnly.setHours(0, 0, 0, 0);

				if (endDateOnly.getTime() === nowDateOnly.getTime()) {
					// End date is today, show as ending at 6 PM
					const endOfDay = new Date(startDate);
					endOfDay.setHours(DEFAULT_WORKING_DAY_END_HOUR, 0, 0, 0);
					const relativeTime = getRelativeTime(endOfDay, now);
					return {
						status: 'finished',
						label: 'Finished',
						description: `Ended ${relativeTime}`
					};
				}
			}
		}

		// Normal case - use actual end time
		const relativeTime = getRelativeTime(endDate, now);
		return {
			status: 'finished',
			label: 'Finished',
			description: `Ended ${relativeTime}`
		};
	}

	// Currently active
	// For edge case closures, show working day end (6 PM) as end time
	const timeDifferenceMinutes = (endDate.getTime() - startDate.getTime()) / (1000 * 60);
	if (timeDifferenceMinutes <= 30 && 'timing' in closure && closure.timing) {
		const timing = closure.timing.toLowerCase();
		if (timing.includes('btwn') || timing.includes('between') || timing.includes('peak') ||
		    timing.includes('am') || timing.includes('pm') || timing.includes('-')) {
			// Check if this is a multi-day closure or today
			const startDateOnly = new Date(startDate);
			startDateOnly.setHours(0, 0, 0, 0);
			const endDateOnly = new Date(endDate);
			endDateOnly.setHours(0, 0, 0, 0);
			const nowDateOnly = new Date(now);
			nowDateOnly.setHours(0, 0, 0, 0);

			if (endDateOnly.getTime() === nowDateOnly.getTime()) {
				// End date is today, show as ending at 6 PM
				const endOfDay = new Date(startDate);
				endOfDay.setHours(DEFAULT_WORKING_DAY_END_HOUR, 0, 0, 0);
				const endRelativeTime = getRelativeTime(endOfDay, now);
				return {
					status: 'active',
					label: 'Active Now',
					description: `Ends ${endRelativeTime}`
				};
			} else if (endDateOnly > nowDateOnly) {
				// Multi-day closure - show end date
				const endRelativeTime = getRelativeTime(endDateOnly, now);
				return {
					status: 'active',
					label: 'Active Now',
					description: `Ends ${endRelativeTime}`
				};
			}
		}
	}

	// Normal case
	const endRelativeTime = getRelativeTime(endDate, now);
	return {
		status: 'active',
		label: 'Active Now',
		description: `Ends ${endRelativeTime}`
	};
}

/**
 * Get relative time description (e.g., "2 hours ago", "in 3 hours")
 */
function getRelativeTime(date: Date, from: Date): string {
	const diffMs = date.getTime() - from.getTime();
	const diffMinutes = Math.floor(Math.abs(diffMs) / (1000 * 60));
	const diffHours = Math.floor(diffMinutes / 60);
	const diffDays = Math.floor(diffHours / 24);

	const isPast = diffMs < 0;
	const prefix = isPast ? '' : 'in ';
	const suffix = isPast ? ' ago' : '';

	if (diffMinutes < 1) {
		return 'just now';
	} else if (diffMinutes < 60) {
		return `${prefix}${diffMinutes} minute${diffMinutes !== 1 ? 's' : ''}${suffix}`;
	} else if (diffHours < 24) {
		return `${prefix}${diffHours} hour${diffHours !== 1 ? 's' : ''}${suffix}`;
	} else if (diffDays < 7) {
		return `${prefix}${diffDays} day${diffDays !== 1 ? 's' : ''}${suffix}`;
	} else {
		// Format as date
		return date.toLocaleDateString('en-GB', {
			day: 'numeric',
			month: 'short',
			year: date.getFullYear() !== from.getFullYear() ? 'numeric' : undefined
		});
	}
}
