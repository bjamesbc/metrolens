import { defineConfig } from 'drizzle-kit';

// Read by `pnpm --filter @metrolens/db db:generate`, which compares the schema with the last
// migration and writes the next one. It never connects to a database.
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/schema.ts',
  out: './migrations',
});
