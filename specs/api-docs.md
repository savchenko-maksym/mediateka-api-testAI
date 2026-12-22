# Spec: API documentation

Roadmap task: "API documentation". Sources: `PRD.md` and the product owner's answers of 2026-12-22.

## Goal

A client developer can learn every endpoint of the API and try it from a browser page, without reading the code. The description stays true to the code: a change to an endpoint that is not reflected in the description fails the checks.

## Behavior

Done when:

1. `GET /docs` and `GET /docs/` open the same Swagger UI page that shows the API description, directly or through a redirect.
2. `GET /docs/openapi.yaml` returns the API description as an OpenAPI document.
3. Both addresses answer without a session cookie.
4. Both addresses answer in every environment: `development`, `test` and `production`.
5. The page works with no internet access: everything it loads comes from the API server.
6. The description covers every endpoint the API serves under `/auth` and `/media`, and only those: `/docs` and `/docs/openapi.yaml` are not in it. For each endpoint it gives:
   - the path and query parameters and the request body, with their rules (required fields, types, allowed values, limits, defaults);
   - every success response with its status code and body;
   - every error response the client can cause (400, 401, 404, 409, as applicable) with its status code and body, including 404 `{ message: "Media item not found" }` on `/media/{id}`;
   - examples of requests and responses. Examples may use `demo@example.com` as a sample value.
7. A general section of the description states the error formats, once for the whole API:
   - `{ message, errors: { field: [messages] } }` for 400;
   - `{ message }` for the other errors;
   - 500 `{ message: "Internal server error" }`, which any endpoint can answer when the server fails;
   - 404 `{ message: "Route not found" }` for an address the API does not serve.
8. The description states that authentication uses the `session` cookie, and which endpoints need it.
9. The description matches the current behavior of the code, also where `PRD.md` decides a different rule that is not built yet (rules 11, 13 and 14).
10. "Try it out" sends a real request for every endpoint. After a successful `POST /auth/login` or `POST /auth/register` on the page, requests to `/media` from the page are authenticated.
11. The top of the page tells the reader:
    - to register with `POST /auth/register` or log in with `POST /auth/login` before calling `/media`;
    - that requests change real data;
    - that in `production`, "Try it out" with a login works only over HTTPS.

    The hint names no demo user.

12. `npm test` fails when the set of endpoints (method and path) the API serves under `/auth` and `/media` differs from the set in `docs/openapi.yaml`, in either direction.
13. `npm test` fails when `GET /docs` or `GET /docs/openapi.yaml` without a session cookie does not answer 200.
14. The description is in English.
15. `README.md` has a section that says where to open the documentation.
16. `CLAUDE.md` has a rule: when an endpoint changes, update `docs/openapi.yaml` in the same change.

## Edge cases

- **No session**: the page and the description load. A "Try it out" call to `/media` or `GET /auth/me` answers 401 until the reader registers or logs in.
- **Expired or logged-out session**: calls that need a session answer 401, the same as with no session.
- **`production` over plain HTTP**: the `session` cookie has the `Secure` flag, so the browser does not keep it. `POST /auth/login` answers 200, but the next call to `/media` answers 401. The cookie behavior stays as it is; the page hint warns about it.
- **Empty database or no seed**: the demo user may not exist. The reader registers a new account from the page.
- **Trailing slash**: `/docs/` opens the same page as `/docs`. Other spellings, such as `/DOCS`, behave as the other routes of the API do, with no special rule.
- **Rules decided but not built**: the description shows `rating: null` as rejected with 400, and `completedAt` in a request body as an unknown field rejected with 400. The completion date is set by the server to the current time.
- **Unknown query parameters**: the description shows them as ignored, because the code ignores them today.
- **Page past the end of the list**: the description shows an empty `items` list with status 200, because the code does this today.
- **New endpoint without a description**: `npm test` fails.
- **Description of an endpoint that no longer exists**: `npm test` fails.
- **Changed fields of an existing endpoint**: `npm test` does not catch this. The review must catch it.

## Out of scope

- Any change to how the API behaves, including the `Secure` flag of the `session` cookie. Odd behavior found while writing the description is reported, and the description shows it as it is.
- Building the description from the Zod schemas.
- Generating client code from the description.
- API versioning.
- The "Later" list and the "Open questions" of `PRD.md`.
- Checking that real responses match the schemas in the description.

## Open questions

None. All questions were answered on 2026-12-22.
