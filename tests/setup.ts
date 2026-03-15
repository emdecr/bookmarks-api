import { pool } from "../src/db/pool.js";

export const TEST_API_KEY = "test-api-key";
export let testUserId: string;

export async function setupTestDb() {
  // Clean slate
  await pool.query("DELETE FROM bookmarks");
  await pool.query("DELETE FROM users");

  // Create test user
  const result = await pool.query(
    "INSERT INTO users (api_key, name) VALUES ($1, $2) RETURNING id",
    [TEST_API_KEY, "Test User"]
  );
  testUserId = result.rows[0].id;
}

export async function teardownTestDb() {
  await pool.query("DELETE FROM bookmarks");
  await pool.query("DELETE FROM users");
  await pool.end();
}