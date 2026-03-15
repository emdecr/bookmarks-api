import { Router, Request, Response, NextFunction } from "express";
import { pool } from "../db/pool.js";
import { AppError } from "../errors/AppError.js";
import {
  createBookmarkSchema,
  updateBookmarkSchema,
  listBookmarksSchema,
} from "../schemas/bookmark.js";

export const bookmarksRouter = Router();

// Helper: wrap async route handlers
const asyncHandler =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction) =>
    fn(req, res, next).catch(next);

// POST /bookmarks
bookmarksRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const parsed = createBookmarkSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(422, "Validation failed", parsed.error.flatten());
    }

    const { url, title, description, tags } = parsed.data;
    const userId = req.userId; // set by auth middleware

    const result = await pool.query(
      `INSERT INTO bookmarks (user_id, url, title, description, tags)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [userId, url, title, description ?? null, tags]
    );

    res.status(201).json({ data: result.rows[0] });
  })
);

// GET /bookmarks
bookmarksRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const parsed = listBookmarksSchema.safeParse(req.query);
    if (!parsed.success) {
      throw new AppError(422, "Invalid query parameters", parsed.error.flatten());
    }

    const { limit, offset, tag, search } = parsed.data;
    const userId = req.userId;

    let query = `SELECT * FROM bookmarks WHERE user_id = $1`;
    const params: unknown[] = [userId];
    let paramIndex = 2;

    if (tag) {
      query += ` AND $${paramIndex} = ANY(tags)`;
      params.push(tag);
      paramIndex++;
    }

    if (search) {
      query += ` AND (title ILIKE $${paramIndex} OR description ILIKE $${paramIndex})`;
      params.push(`%${search}%`);
      paramIndex++;
    }

    // Get total count for pagination metadata
    const countResult = await pool.query(
      query.replace("SELECT *", "SELECT COUNT(*)"),
      params
    );
    const total = parseInt(countResult.rows[0].count, 10);

    query += ` ORDER BY created_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
    params.push(limit, offset);

    const result = await pool.query(query, params);

    res.json({
      data: result.rows,
      meta: { total, limit, offset },
    });
  })
);

// GET /bookmarks/:id
bookmarksRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const result = await pool.query(
      `SELECT * FROM bookmarks WHERE id = $1 AND user_id = $2`,
      [req.params.id, req.userId]
    );

    if (result.rows.length === 0) {
      throw new AppError(404, "Bookmark not found");
    }

    res.json({ data: result.rows[0] });
  })
);

// PATCH /bookmarks/:id
bookmarksRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const parsed = updateBookmarkSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(422, "Validation failed", parsed.error.flatten());
    }

    const fields = parsed.data;
    if (Object.keys(fields).length === 0) {
      throw new AppError(422, "No fields to update");
    }

    // Build dynamic SET clause
    const setClauses: string[] = [];
    const params: unknown[] = [];
    let paramIndex = 1;

    for (const [key, value] of Object.entries(fields)) {
      setClauses.push(`${key} = $${paramIndex}`);
      params.push(value);
      paramIndex++;
    }

    setClauses.push(`updated_at = now()`);

    params.push(req.params.id, req.userId);
    const query = `
      UPDATE bookmarks
      SET ${setClauses.join(", ")}
      WHERE id = $${paramIndex} AND user_id = $${paramIndex + 1}
      RETURNING *
    `;

    const result = await pool.query(query, params);

    if (result.rows.length === 0) {
      throw new AppError(404, "Bookmark not found");
    }

    res.json({ data: result.rows[0] });
  })
);

// DELETE /bookmarks/:id
bookmarksRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const result = await pool.query(
      `DELETE FROM bookmarks WHERE id = $1 AND user_id = $2 RETURNING id`,
      [req.params.id, req.userId]
    );

    if (result.rows.length === 0) {
      throw new AppError(404, "Bookmark not found");
    }

    res.status(204).send();
  })
);