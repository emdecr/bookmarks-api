import { Request, Response, NextFunction } from "express";
import { pool } from "../db/pool.js";
import { AppError } from "../errors/AppError.js";

export async function authMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction
) {
  const apiKey = req.headers["x-api-key"];

  if (!apiKey || typeof apiKey !== "string") {
    return next(new AppError(401, "Missing API key"));
  }

  const result = await pool.query(
    "SELECT id FROM users WHERE api_key = $1",
    [apiKey]
  );

  if (result.rows.length === 0) {
    return next(new AppError(401, "Invalid API key"));
  }

  req.userId = result.rows[0].id;
  next();
}