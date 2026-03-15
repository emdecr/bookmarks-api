import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import { setupTestDb, teardownTestDb, TEST_API_KEY } from "./setup.js";

const api = request(app);
const headers = { "x-api-key": TEST_API_KEY };

beforeAll(async () => await setupTestDb());
afterAll(async () => await teardownTestDb());

describe("POST /bookmarks", () => {
  it("creates a bookmark", async () => {
    const res = await api
      .post("/bookmarks")
      .set(headers)
      .send({
        url: "https://example.com",
        title: "Example",
        tags: ["test"],
      });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      url: "https://example.com",
      title: "Example",
      tags: ["test"],
    });
    expect(res.body.data.id).toBeDefined();
  });

  it("rejects invalid URL", async () => {
    const res = await api
      .post("/bookmarks")
      .set(headers)
      .send({ url: "not-a-url", title: "Bad" });

    expect(res.status).toBe(422);
  });

  it("rejects missing title", async () => {
    const res = await api
      .post("/bookmarks")
      .set(headers)
      .send({ url: "https://example.com" });

    expect(res.status).toBe(422);
  });

  it("rejects request without API key", async () => {
    const res = await api
      .post("/bookmarks")
      .send({ url: "https://example.com", title: "No Auth" });

    expect(res.status).toBe(401);
  });
});

describe("GET /bookmarks", () => {
  beforeEach(async () => await setupTestDb());

  it("returns paginated results", async () => {
    // Seed 3 bookmarks
    for (let i = 0; i < 3; i++) {
      await api
        .post("/bookmarks")
        .set(headers)
        .send({ url: `https://example.com/${i}`, title: `Bookmark ${i}` });
    }

    const res = await api
      .get("/bookmarks?limit=2&offset=0")
      .set(headers);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.meta.total).toBe(3);
  });

  it("filters by tag", async () => {
    await api
      .post("/bookmarks")
      .set(headers)
      .send({ url: "https://a.com", title: "A", tags: ["javascript"] });
    await api
      .post("/bookmarks")
      .set(headers)
      .send({ url: "https://b.com", title: "B", tags: ["python"] });

    const res = await api
      .get("/bookmarks?tag=javascript")
      .set(headers);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].tags).toContain("javascript");
  });
});

describe("GET /bookmarks/:id", () => {
  it("returns 404 for nonexistent bookmark", async () => {
    const res = await api
      .get("/bookmarks/00000000-0000-0000-0000-000000000000")
      .set(headers);

    expect(res.status).toBe(404);
  });
});

describe("PATCH /bookmarks/:id", () => {
  it("updates a bookmark", async () => {
    const create = await api
      .post("/bookmarks")
      .set(headers)
      .send({ url: "https://old.com", title: "Old Title" });

    const id = create.body.data.id;

    const res = await api
      .patch(`/bookmarks/${id}`)
      .set(headers)
      .send({ title: "New Title" });

    expect(res.status).toBe(200);
    expect(res.body.data.title).toBe("New Title");
    expect(res.body.data.url).toBe("https://old.com"); // unchanged
  });
});

describe("DELETE /bookmarks/:id", () => {
  it("deletes a bookmark and returns 204", async () => {
    const create = await api
      .post("/bookmarks")
      .set(headers)
      .send({ url: "https://delete.me", title: "Delete Me" });

    const id = create.body.data.id;

    const del = await api.delete(`/bookmarks/${id}`).set(headers);
    expect(del.status).toBe(204);

    const get = await api.get(`/bookmarks/${id}`).set(headers);
    expect(get.status).toBe(404);
  });
});