import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import path from 'path';

export default defineConfig({
	plugins: [svelte({ hot: false })],
	test: {
		include: ['src/**/*.test.ts'],
		environment: 'jsdom',
		setupFiles: ['./vitest.setup.ts'],
		globals: true,
		coverage: {
			provider: 'v8',
			reporter: ['text', 'html'],
			include: ['src/lib/**/*.ts'],
			exclude: ['src/lib/**/*.test.ts', 'src/lib/**/__tests__/**']
		}
	},
	resolve: {
		alias: {
			$lib: path.resolve(__dirname, './src/lib'),
			'$app/navigation': path.resolve(__dirname, './src/lib/__mocks__/navigation.ts'),
			'$app/environment': path.resolve(__dirname, './src/lib/__mocks__/environment.ts'),
			'$app/stores': path.resolve(__dirname, './src/lib/__mocks__/stores.ts'),
			'$env/dynamic/private': path.resolve(__dirname, './src/lib/__mocks__/env-dynamic-private.ts'),
			'$env/dynamic/public': path.resolve(__dirname, './src/lib/__mocks__/env-dynamic-public.ts')
		}
	}
});
