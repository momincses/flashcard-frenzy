// lib/db.ts
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from '@/db/schema';

// 1. Add a check to ensure the environment variable exists.
// This provides a clear error message instead of a cryptic crash.
if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL environment variable is missing or empty.');
  }
  
const connectionString = process.env.DATABASE_URL!;
const client = postgres(connectionString, { prepare: false });

export const db = drizzle(client, { schema });