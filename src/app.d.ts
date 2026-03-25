import type { User, ClientUser } from '$lib/server/db/schema';

declare global {
	namespace App {
		interface Error {
			message: string;
			code?: string;
		}
		interface Locals {
			user: User | null;
			sessionId: string | null;
		}
		interface PageData {
			user?: ClientUser | null;
		}
		interface Platform {}
	}
}

export {};
