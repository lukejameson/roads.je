import { writable } from 'svelte/store';
import type { User, MapFilters, OfficialClosure, UserClosure } from './types';

export const user = writable<User | null>(null);

export const mapFilters = writable<MapFilters>({
	showOfficial: true,
	showUser: true,
	types: ['accident', 'tree_down', 'flooding', 'event', 'roadworks', 'other'],
	severities: ['low', 'medium', 'high'],
	tiaLevels: ['Low', 'Medium', 'High'],
	dateFrom: null,
	dateTo: null,
	minTrustScore: 0,
	searchQuery: '',
	showTimeInactive: true // Show time-inactive closures by default
});

export const officialClosures = writable<OfficialClosure[]>([]);
export const userClosures = writable<UserClosure[]>([]);
export const selectedClosure = writable<OfficialClosure | UserClosure | null>(null);
export const isLoading = writable<boolean>(false);
