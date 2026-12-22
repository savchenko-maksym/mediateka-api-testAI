import { readFile } from "node:fs/promises";
import type { Router } from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { app } from "../app.ts";
import { authRouter } from "../auth/auth.router.ts";
import { mediaRouter } from "../media/media.router.ts";
import { OPENAPI_PATH } from "./docs.router.ts";

// Routers whose endpoints the description must cover, by mount path in app.ts.
const documentedRouters: Record<string, Router> = {
  "/auth": authRouter,
  "/media": mediaRouter,
};

const HTTP_METHODS = ["get", "post", "put", "patch", "delete"];

type RouteLayer = {
  route: { path: string; methods: Record<string, boolean> };
};

function isRouteLayer(layer: unknown): layer is RouteLayer {
  if (typeof layer !== "object" || layer === null || !("route" in layer)) {
    return false;
  }
  const { route } = layer;
  return (
    typeof route === "object" &&
    route !== null &&
    "path" in route &&
    typeof route.path === "string" &&
    "methods" in route &&
    typeof route.methods === "object"
  );
}

// "GET /media/{id}" for each route; Express ":id" becomes OpenAPI "{id}".
function servedEndpoints(): string[] {
  return Object.entries(documentedRouters).flatMap(([prefix, router]) => {
    const stack: unknown[] = router.stack;
    return stack.filter(isRouteLayer).flatMap(({ route }) => {
      const routePath = route.path === "/" ? "" : route.path;
      const fullPath = `${prefix}${routePath}`.replace(/:(\w+)/g, "{$1}");
      return Object.keys(route.methods)
        .filter((method) => route.methods[method] === true)
        .map((method) => `${method.toUpperCase()} ${fullPath}`);
    });
  });
}

async function describedEndpoints(): Promise<string[]> {
  const doc: unknown = parse(await readFile(OPENAPI_PATH, "utf8"));
  if (typeof doc !== "object" || doc === null || !("paths" in doc)) {
    throw new Error("docs/openapi.yaml has no paths");
  }
  const paths = doc.paths as Record<string, Record<string, unknown>>;
  return Object.entries(paths).flatMap(([path, item]) =>
    Object.keys(item)
      .filter((key) => HTTP_METHODS.includes(key))
      .map((method) => `${method.toUpperCase()} ${path}`),
  );
}

describe("docs/openapi.yaml", () => {
  it("describes exactly the endpoints the API serves", async () => {
    const served = servedEndpoints().sort();
    const described = (await describedEndpoints()).sort();

    expect(served.length).toBeGreaterThan(0);
    expect(described).toEqual(served);
  });
});

describe("GET /docs", () => {
  it("serves the Swagger UI page without a session", async () => {
    const res = await request(app).get("/docs/");

    expect(res.status).toBe(200);
    expect(res.type).toBe("text/html");
    expect(res.text).toContain("swagger-ui-bundle.js");
  });

  it("redirects /docs to /docs/", async () => {
    const res = await request(app).get("/docs");

    expect(res.status).toBe(301);
    expect(res.headers["location"]).toBe("/docs/");
  });

  it("serves the description without a session", async () => {
    const res = await request(app).get("/docs/openapi.yaml");

    expect(res.status).toBe(200);
    expect(parse(res.text)).toHaveProperty("openapi");
  });
});
