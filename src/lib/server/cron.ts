import cron from 'node-cron';
import { refreshOfficialClosures, refreshOfficialSigns, refreshAdhocNotices, cleanupExpiredCache } from './arcgis';
import { cleanupResolvedPhotos } from './photos';
import { deleteExpiredSessions } from './auth';
import { broadcastDataRefresh } from './broadcast';
import { expireOldClosures } from './closureExpiry';

// Helper to get default date range for cron jobs (today + 30 days, matching UI limit)
function getCronDateRange(): { dateFrom: string; dateTo: string } {
	const today = new Date();
	const thirtyDaysLater = new Date(today);
	thirtyDaysLater.setDate(today.getDate() + 30);

	return {
		dateFrom: today.toISOString().split('T')[0],
		dateTo: thirtyDaysLater.toISOString().split('T')[0]
	};
}

export function startCronJobs() {
	// Refresh official closures, signs, and adhoc notices every 15 minutes
	cron.schedule('*/15 * * * *', async () => {
		console.log('Running official closures, signs, and adhoc notices refresh...');
		try {
			const { dateFrom, dateTo } = getCronDateRange();
			await Promise.all([
				refreshOfficialClosures(dateFrom, dateTo),
				refreshOfficialSigns(dateFrom, dateTo),
				refreshAdhocNotices(dateFrom, dateTo)
			]);
			console.log('Official closures, signs, and adhoc notices refreshed successfully');

			// Broadcast to all connected clients to refresh their data
			broadcastDataRefresh();
		} catch (error) {
			console.error('Error refreshing official data:', error);
		}
	});

	// Cleanup resolved photos daily at 3am
	cron.schedule('0 3 * * *', async () => {
		console.log('Running photo cleanup...');
		try {
			await cleanupResolvedPhotos();
			console.log('Photo cleanup completed');
		} catch (error) {
			console.error('Error cleaning up photos:', error);
		}
	});

	// Cleanup expired sessions daily at 4am
	cron.schedule('0 4 * * *', async () => {
		console.log('Cleaning up expired sessions...');
		try {
			await deleteExpiredSessions();
			console.log('Session cleanup completed');
		} catch (error) {
			console.error('Error cleaning up sessions:', error);
		}
	});

	// Cleanup expired cache entries daily at 4:30am
	cron.schedule('30 4 * * *', async () => {
		console.log('Cleaning up expired cache entries...');
		try {
			const deletedCount = await cleanupExpiredCache();
			console.log(`Cache cleanup completed: ${deletedCount} entries deleted`);
		} catch (error) {
			console.error('Error cleaning up cache:', error);
		}
	});

	// Expire old user closures daily at 5am
	cron.schedule('0 5 * * *', async () => {
		console.log('Running user closure expiry...');
		try {
			const expiredCount = await expireOldClosures();
			console.log(`Closure expiry completed: ${expiredCount} closures expired`);

			// Broadcast refresh if any closures were expired
			if (expiredCount > 0) {
				broadcastDataRefresh();
			}
		} catch (error) {
			console.error('Error expiring closures:', error);
		}
	});

	console.log('Cron jobs scheduled');

	// Run initial fetch of official closures, signs, and adhoc notices
	const { dateFrom, dateTo } = getCronDateRange();
	Promise.all([
		refreshOfficialClosures(dateFrom, dateTo),
		refreshOfficialSigns(dateFrom, dateTo),
		refreshAdhocNotices(dateFrom, dateTo)
	]).catch(console.error);
}
