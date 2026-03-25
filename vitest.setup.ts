import 'fake-indexeddb/auto';
import { vi } from 'vitest';

// Mock navigator.onLine
Object.defineProperty(navigator, 'onLine', {
	writable: true,
	value: true
});

// Mock ServiceWorkerRegistration globally
global.ServiceWorkerRegistration = class MockServiceWorkerRegistration {
	sync = {
		register: vi.fn().mockResolvedValue(undefined)
	};
} as unknown as typeof ServiceWorkerRegistration;

// Mock fetch globally
global.fetch = vi.fn();

// Mock Cache API
const mockCache = {
	put: vi.fn().mockResolvedValue(undefined),
	match: vi.fn().mockResolvedValue(undefined),
	delete: vi.fn().mockResolvedValue(true),
	keys: vi.fn().mockResolvedValue([]),
	add: vi.fn().mockResolvedValue(undefined),
	addAll: vi.fn().mockResolvedValue(undefined)
};

global.caches = {
	open: vi.fn().mockResolvedValue(mockCache),
	delete: vi.fn().mockResolvedValue(true),
	keys: vi.fn().mockResolvedValue([]),
	match: vi.fn().mockResolvedValue(undefined),
	has: vi.fn().mockResolvedValue(false)
} as unknown as CacheStorage;

// Mock URL.createObjectURL
global.URL.createObjectURL = vi.fn().mockReturnValue('blob:mock-url');
global.URL.revokeObjectURL = vi.fn();

// Mock service worker registration
Object.defineProperty(navigator, 'serviceWorker', {
	writable: true,
	value: {
		ready: Promise.resolve({
			sync: {
				register: vi.fn().mockResolvedValue(undefined)
			}
		})
	}
});

// Mock atob/btoa for photo encoding
if (typeof global.atob === 'undefined') {
	global.atob = (str: string) => Buffer.from(str, 'base64').toString('binary');
}
if (typeof global.btoa === 'undefined') {
	global.btoa = (str: string) => Buffer.from(str, 'binary').toString('base64');
}

// Mock Blob if needed
if (typeof global.Blob === 'undefined') {
	global.Blob = class MockBlob {
		size: number;
		type: string;
		private content: unknown[];

		constructor(content?: unknown[], options?: { type?: string }) {
			this.content = content || [];
			this.type = options?.type || '';
			this.size = content ? JSON.stringify(content).length : 0;
		}

		async text() {
			return JSON.stringify(this.content);
		}

		async arrayBuffer() {
			return new ArrayBuffer(this.size);
		}

		slice() {
			return new MockBlob();
		}
	} as unknown as typeof Blob;
}

// Reset mocks between tests
beforeEach(() => {
	vi.clearAllMocks();
});
