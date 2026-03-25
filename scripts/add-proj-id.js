import postgres from 'postgres';

const sql = postgres(process.env.DATABASE_URL);

async function migrate() {
	try {
		console.log('Adding proj_id column to official_closures...');

		await sql.unsafe(`
			ALTER TABLE "official_closures"
			ADD COLUMN IF NOT EXISTS "proj_id" VARCHAR(255)
		`);
		console.log('✓ proj_id column added');

		await sql.unsafe(`
			CREATE INDEX IF NOT EXISTS "official_closures_proj_id_idx"
			ON "official_closures" ("proj_id")
		`);
		console.log('✓ proj_id index created');

	} catch (err) {
		console.error('Migration failed:', err.message);
		process.exit(1);
	} finally {
		await sql.end();
	}
}

migrate();
