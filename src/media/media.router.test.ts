import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../app.ts";
import { prisma } from "../db/prisma.ts";

// An agent keeps the session cookie between requests, like a browser.
let agent = request.agent(app);

beforeEach(async () => {
  // Sessions and media items are deleted together with their user.
  await prisma.user.deleteMany();

  agent = request.agent(app);
  await agent
    .post("/auth/register")
    .send({ email: "user@example.com", password: "password123" });
});

type ListBody = {
  items: { title: string }[];
  totalItems: number;
  totalPages: number;
};

async function getList(query: string): Promise<ListBody> {
  const res = await agent.get(`/media${query}`);
  expect(res.status).toBe(200);
  return res.body as ListBody;
}

async function getTitles(query: string): Promise<string[]> {
  const { items } = await getList(query);
  return items.map((item) => item.title);
}

describe("POST /media", () => {
  it("creates an item with the planned status by default", async () => {
    const res = await agent
      .post("/media")
      .send({ title: "Dune", type: "book" });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      title: "Dune",
      type: "book",
      status: "planned",
      rating: null,
      completedAt: null,
    });
  });

  it("sets the completion date when creating a completed item", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed", rating: 5 });

    const item = await prisma.mediaItem.findFirstOrThrow();
    expect(item.completedAt).toBeInstanceOf(Date);
  });

  it("rejects an item without a title", async () => {
    const res = await agent.post("/media").send({ type: "book" });

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.title");
  });
});

describe("GET /media/:id", () => {
  it("returns an item by id", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: item.id, title: "Dune" });
  });

  it("returns 404 for an item that does not exist", async () => {
    const res = await agent.get("/media/999999");

    expect(res.status).toBe(404);
  });
});

describe("malformed URL encoding in /media/:id", () => {
  it.each(["get", "patch", "delete"] as const)(
    "answers 400 to %s",
    async (method) => {
      const res = await agent[method]("/media/%E0");

      expect(res.status).toBe(400);
      expect(res.body).toEqual({
        message: "path: Failed to decode param '%E0'",
        errors: { path: ["Failed to decode param '%E0'"] },
      });
    },
  );

  it("answers 401 without a session", async () => {
    const res = await request(app).get("/media/%E0");

    expect(res.status).toBe(401);
  });
});

describe("PATCH /media/:id", () => {
  it("updates the title of an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent
      .patch(`/media/${item.id}`)
      .send({ title: "Dune Messiah" });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ title: "Dune Messiah", type: "book" });
  });

  it("rejects an empty update", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({});

    expect(res.status).toBe(400);
  });
});

describe("DELETE /media/:id", () => {
  it("deletes an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(204);
    expect(await prisma.mediaItem.count()).toBe(0);
  });
});

describe("GET /media", () => {
  it("returns 401 without a session", async () => {
    const res = await request(app).get("/media");

    expect(res.status).toBe(401);
  });

  it("lists the newest items first by default", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Third" }, { title: "Second" }, { title: "First" }],
    });
  });

  it("filters items by status", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed" });
    await agent
      .post("/media")
      .send({ title: "Hades", type: "game", status: "planned" });

    const res = await agent.get("/media?status=completed");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });

  it("returns the requested page with the totals", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media?page=2&perPage=2");

    expect(res.body).toMatchObject({
      items: [{ title: "First" }],
      page: 2,
      perPage: 2,
      totalItems: 3,
      totalPages: 2,
    });
  });

  it("rejects an invalid page number", async () => {
    const res = await agent.get("/media?page=0");

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.page");
  });
});

describe("GET /media filtered by type", () => {
  // Oldest first.
  async function createItems(): Promise<void> {
    const user = await prisma.user.findFirstOrThrow();
    const items = [
      { title: "Book four", type: "book", status: "completed", rating: 4 },
      { title: "Movie", type: "movie", status: "completed", rating: 5 },
      { title: "Book planned", type: "book", status: "planned", rating: null },
      { title: "Series", type: "series", status: "in_progress", rating: null },
      { title: "Book five", type: "book", status: "completed", rating: 5 },
      { title: "Game", type: "game", status: "planned", rating: null },
    ] as const;
    await prisma.mediaItem.createMany({
      data: items.map((item, index) => ({
        ...item,
        userId: user.id,
        createdAt: new Date(Date.UTC(2026, 0, index + 1)),
      })),
    });
  }

  it.each([
    ["?type=book", ["Book five", "Book planned", "Book four"]],
    ["?type=movie", ["Movie"]],
    ["?type=series", ["Series"]],
    ["?type=game", ["Game"]],
    ["", ["Game", "Book five", "Series", "Book planned", "Movie", "Book four"]],
    ["?type=book&status=completed", ["Book five", "Book four"]],
  ])("lists only the matching items for '%s'", async (query, expected) => {
    await createItems();

    const { items, totalItems } = await getList(query);

    expect(items.map((item) => item.title)).toEqual(expected);
    expect(totalItems).toBe(expected.length);
  });

  it("filters, then sorts by rating, then splits into pages", async () => {
    await createItems();

    const query = "?type=book&sortBy=rating&perPage=2";

    expect(await getList(`${query}&page=1`)).toMatchObject({
      items: [{ title: "Book five" }, { title: "Book four" }],
      totalItems: 3,
      totalPages: 2,
    });
    expect(await getTitles(`${query}&page=2`)).toEqual(["Book planned"]);
  });

  it("returns an empty list when no item matches", async () => {
    await createItems();

    expect(await getList("?type=game&status=completed")).toMatchObject({
      items: [],
      totalItems: 0,
      totalPages: 0,
    });
  });

  it("returns an empty page with the filtered totals past the end", async () => {
    await createItems();

    expect(await getList("?type=book&page=99")).toMatchObject({
      items: [],
      totalItems: 3,
      totalPages: 1,
    });
  });

  it.each([
    "?type=",
    "?type=podcast",
    "?type=Book",
    "?type=book&type=movie",
    "?type=book&type=book",
  ])("rejects %s with the error under type", async (query) => {
    const res = await agent.get(`/media${query}`);

    expect(res.status).toBe(400);
    const { errors } = res.body as { errors: Record<string, string[]> };
    expect(Object.keys(errors)).toEqual(["type"]);
  });
});

describe("GET /media sorted by rating", () => {
  // Oldest first. The ids run against the creation dates, so an order by id
  // alone gives a different result.
  async function createItems(): Promise<void> {
    const user = await prisma.user.findFirstOrThrow();
    const items = [
      { title: "Planned old", status: "planned", rating: null },
      { title: "Four old", status: "completed", rating: 4 },
      { title: "Two", status: "completed", rating: 2 },
      { title: "Completed unrated", status: "completed", rating: null },
      { title: "Five", status: "completed", rating: 5 },
      { title: "In progress", status: "in_progress", rating: null },
      { title: "Four new", status: "completed", rating: 4 },
      { title: "Planned new", status: "planned", rating: null },
    ] as const;
    await prisma.mediaItem.createMany({
      data: items
        .map((item, index) => ({
          ...item,
          type: "book" as const,
          userId: user.id,
          createdAt: new Date(Date.UTC(2026, 0, index + 1)),
        }))
        .reverse(),
    });
  }

  const unratedNewestFirst = [
    "Planned new",
    "In progress",
    "Completed unrated",
    "Planned old",
  ];
  const highestFirst = [
    "Five",
    "Four new",
    "Four old",
    "Two",
    ...unratedNewestFirst,
  ];
  const lowestFirst = [
    "Two",
    "Four new",
    "Four old",
    "Five",
    ...unratedNewestFirst,
  ];

  it.each([
    ["?sortBy=rating", highestFirst],
    ["?sortBy=rating&sortOrder=desc", highestFirst],
    ["?sortBy=rating&sortOrder=asc", lowestFirst],
  ])(
    "orders %s with unrated items last and ties newest first",
    async (query, expected) => {
      await createItems();

      expect(await getTitles(query)).toEqual(expected);
    },
  );

  it("keeps the totals of the unsorted list", async () => {
    await createItems();

    const sorted = await getList("?sortBy=rating&perPage=3");

    const { totalItems, totalPages } = await getList("?perPage=3");
    expect(sorted).toMatchObject({ totalItems, totalPages });
    expect(totalItems).toBe(8);
  });

  it("sorts the whole filtered list before it splits it into pages", async () => {
    await createItems();

    // The two items rated 4 are on different pages.
    const query = "?status=completed&sortBy=rating&perPage=2";

    expect(await getTitles(`${query}&page=1`)).toEqual(["Five", "Four new"]);
    expect(await getTitles(`${query}&page=2`)).toEqual(["Four old", "Two"]);
    expect(await getTitles(`${query}&page=3`)).toEqual(["Completed unrated"]);
  });

  it("returns an empty page with the real totals past the end", async () => {
    await createItems();

    expect(await getList("?sortBy=rating&page=99")).toMatchObject({
      items: [],
      totalItems: 8,
      totalPages: 1,
    });
  });

  it.each([
    ["planned", ["Planned new", "Planned old"]],
    ["in_progress", ["In progress"]],
  ])("lists %s items newest first", async (status, expected) => {
    await createItems();

    expect(await getTitles(`?status=${status}&sortBy=rating`)).toEqual(
      expected,
    );
  });

  it.each(["asc", "desc"])(
    "lists items newest first in %s order when none is rated",
    async (sortOrder) => {
      await createItems();
      await prisma.mediaItem.deleteMany({ where: { rating: { not: null } } });

      expect(await getTitles(`?sortBy=rating&sortOrder=${sortOrder}`)).toEqual(
        unratedNewestFirst,
      );
    },
  );

  it("rejects sortOrder without sortBy", async () => {
    const res = await agent.get("/media?sortOrder=asc");

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      message: "sortOrder: sortOrder works only together with sortBy",
      errors: { sortOrder: ["sortOrder works only together with sortBy"] },
    });
  });

  it.each([
    ["sortBy", "?sortBy=title"],
    ["sortBy", "?sortBy="],
    ["sortOrder", "?sortBy=rating&sortOrder=up"],
    ["sortOrder", "?sortOrder=up"],
  ])("reports an invalid %s in %s", async (field, query) => {
    const res = await agent.get(`/media${query}`);

    expect(res.status).toBe(400);
    const { errors } = res.body as { errors: Record<string, string[]> };
    expect(Object.keys(errors)).toEqual([field]);
  });
});

describe("another user's items", () => {
  beforeEach(async () => {
    const otherAgent = request.agent(app);
    await otherAgent
      .post("/auth/register")
      .send({ email: "other@example.com", password: "password123" });
    await otherAgent.post("/media").send({ title: "Hades", type: "game" });
  });

  it("returns 404 when reading another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(404);
  });

  it("returns 404 and changes nothing when updating another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({ title: "Mine" });

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.findFirstOrThrow()).toEqual(item);
  });

  it("returns 404 and keeps the item when deleting another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.count()).toBe(1);
  });

  it("lists only the user's own items", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });

  it("lists only the user's own items when filtering by type", async () => {
    await agent.post("/media").send({ title: "Celeste", type: "game" });

    const res = await agent.get("/media?type=game");

    expect(res.body).toMatchObject({
      items: [{ title: "Celeste" }],
      totalItems: 1,
    });
  });

  it("lists only the user's own items when sorting by rating", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });

    const res = await agent.get("/media?sortBy=rating");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });
});
