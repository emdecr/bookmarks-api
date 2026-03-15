import express from "express";
import { healthRouter } from "./routes/health.js";
import { bookmarksRouter } from "./routes/bookmarks.js";
import { authMiddleware } from "./middleware/auth.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { requestLogger } from "./middleware/requestLogger.js";

const app = express();

app.use(express.json());
app.use(requestLogger);

// Public routes
app.use("/health", healthRouter);

// Protected routes
app.use("/bookmarks", authMiddleware, bookmarksRouter);

// Error handler (must be last)
app.use(errorHandler);

export { app };