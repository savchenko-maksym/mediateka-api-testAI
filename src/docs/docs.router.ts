import path from "node:path";
import { Router, type RequestHandler } from "express";
import swaggerUi from "swagger-ui-express";

const DOCS_DIR = path.join(import.meta.dirname, "../../docs");
const OPENAPI_FILE = "openapi.yaml";

export const OPENAPI_PATH = path.join(DOCS_DIR, OPENAPI_FILE);

export function sendDescription(docsDir: string): RequestHandler {
  return (_req, res) => {
    // With `root`, a dot-folder in the path to the project does not cause 404.
    res.type("yaml").sendFile(OPENAPI_FILE, { root: docsDir });
  };
}

export const docsRouter = Router();

docsRouter.get("/openapi.yaml", sendDescription(DOCS_DIR));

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

// `swaggerUi.serve` exposes the whole swagger-ui-dist folder. Its own page and
// initializer show the Petstore demo from a third-party server.
docsRouter.get("/index.html", (req, res) => {
  res.redirect(301, `${req.baseUrl}/`);
});
docsRouter.get("/swagger-initializer.js", (_req, _res, next) => {
  next("router");
});

docsRouter.use(swaggerUi.serve);

docsRouter.get(
  "/",
  swaggerUi.setup(null, {
    customSiteTitle: "Mediateka API",
    swaggerUrl: "/docs/openapi.yaml",
    // The default validator sends the description URL to a third-party server.
    swaggerOptions: { validatorUrl: null },
  }),
);
