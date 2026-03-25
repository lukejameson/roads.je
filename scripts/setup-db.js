import postgres from 'postgres';

const sql = postgres(process.env.DATABASE_URL);

async function setupExtensions() {
	try {
		console.log('Setting up database extensions...');

		await sql.unsafe('CREATE EXTENSION IF NOT EXISTS pg_trgm');
		console.log('✓ pg_trgm extension ready');

		await sql.unsafe('CREATE EXTENSION IF NOT EXISTS unaccent');
		console.log('✓ unaccent extension ready');

		// Create index only if roads table exists
		const tablesResult = await sql`
			SELECT EXISTS (
				SELECT FROM information_schema.tables
				WHERE table_name = 'roads'
			) as exists
		`;

		if (tablesResult[0].exists) {
			await sql.unsafe(
				'CREATE INDEX IF NOT EXISTS idx_roads_road_trgm ON roads USING gin (road gin_trgm_ops)'
			);
			console.log('✓ Trigram index ready');
		}

		console.log('Database setup complete!');
	} catch (error) {
		console.error('Database setup error:', error.message);
		// Don't exit - let the app continue
	} finally {
		await sql.end();
	}
}

setupExtensions();
