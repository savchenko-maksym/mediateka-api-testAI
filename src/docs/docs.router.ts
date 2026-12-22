import path from "node:path";
import { Router } from "express";
import swaggerUi from "swagger-ui-express";

export const OPENAPI_PATH = path.join(
  import.meta.dirname,
  "../../docs/openapi.yaml",
);

export const docsRouter = Router();

docsRouter.get("/openapi.yaml", (_req, res) => {
  res.type("yaml").sendFile(OPENAPI_PATH);
});

// The page loads its files by relative URLs, which resolve correctly only
// from `/docs/`, so `/docs` redirects there.
docsRouter.get("/", (req, res, next) => {
  const pathname = req.originalUrl.split("?")[0] ?? "";
  if (!pathname.endsWith("/")) {
    res.redirect(301, `${req.baseUrl}/`);
    return;
  }
  next();
});

docsRouter.use(
  "/",
  swaggerUi.serve,
  swaggerUi.setup(null, {
    customSiteTitle: "Mediateka API",
    swaggerUrl: "/docs/openapi.yaml",
  }),
);
