# Mediateka API

REST API for a personal media list. Express 5, Prisma 7 on SQLite, Zod 4, TypeScript run directly by Node 24 (no build step). Code is grouped by feature: `src/<feature>/<feature>.{router,controller,service,schema}.ts`.

## Docs

- `PRD.md`: product rules and open questions. Read it before you change how auth or media items behave, or add a validation or business rule. It also lists rules that are decided but not yet built.
- `ROADMAP.md`: planned tasks in priority order. Read it before you pick the next task or plan new work.
- `docs/openapi.yaml`: the API description served at `/docs`. Update it in the same change as any endpoint change; `npm test` checks methods and paths, not fields.
- `specs/`: one spec per feature. Read the feature's spec before you plan, build or review that feature.

## Reuse before you write

Middleware and helpers:

- `validate({ body, query, params })` in `src/middleware/validate.ts`: Zod-parses the request. The parsed body replaces `req.body`; parsed query and params go to `res.locals.query` and `res.locals.params`. Type them through `Response<unknown, Locals>`, as in `src/media/media.controller.ts`.
- `authenticate` and `getAuthUser(res)` in `src/middleware/authenticate.ts`: put `authenticate` on the router, read the user with `getAuthUser(res)`. Session cookie helpers live in the same file.
- `errorHandler` in `src/middleware/error-handler.ts`: turns a `ZodError` into 400 `{ message, errors }` and an `http-errors` error into its status. Throw `createError(status, message)` from `http-errors` for HTTP errors.
- `hashToken` in `src/helpers/hash-token.ts`: SHA-256 for tokens stored in the database.
- `applyCompletionRule` in `src/media/completion-rule.ts`: the single place for status, rating and `completedAt` rules. Put new rules about these fields here, with unit tests in `completion-rule.test.ts`.
- `prisma` from `src/db/prisma.ts`, `env` from `src/config/env.ts`, `logger` from `src/logger.ts`.

Schemas:

- Media: `src/media/media.schema.ts` has `mediaTypeSchema`, `mediaStatusSchema`, `ratingSchema`, `createMediaSchema`, `updateMediaSchema`, `listMediaQuerySchema`, `mediaIdParamsSchema` and the inferred input types. Build enum schemas from `generated/prisma/enums.ts`.
- Auth: `registerSchema` and `loginSchema` in `src/auth/auth.schema.ts`.
- Body schemas are `z.strictObject`, so unknown fields fail with 400. Keep new body schemas strict.

## Checks

Run all four after a change. All four pass on the initial commit.

```sh
npm test
npm run lint
npm run typecheck
npm run format:check
```

## Pitfalls

- **Ownership**: scope every media query by `userId`. Use `findFirst`, `updateMany` or `deleteMany` with `{ id, userId }`, or the `where: { id, userId }` pattern in `src/media/media.service.ts`, so another user's item answers 404.
- **Response shape**: select fields through `mediaSelect` in `src/media/media.service.ts`, which keeps `userId` out of responses.
- **Express 5**: an async handler that throws reaches `errorHandler` on its own; throw and let it propagate. Read validated query and params from `res.locals`, because `req.query` is a getter in Express 5.
- **Business-rule errors** are thrown as `ZodError` with a `custom` issue, so they answer 400 in the validation format. This is the intended product behaviour (`PRD.md`, rule 16).
- **TypeScript**: `erasableSyntaxOnly` is on. Use string unions and `as const` objects in place of `enum`, `namespace` and constructor parameter properties. Relative imports end in `.ts`.
- **Prisma client** is generated into `generated/prisma`, which git ignores. After you edit `prisma/schema.prisma`, the client needs `npx prisma generate` and a new migration; ask before you run either.
- **Database commands**: `npm run db:reset` wipes `dev.db` and reseeds it; ask before you run it. The seed works only on an empty database. `npm test` deletes and re-migrates `test.db` (`vitest.global-setup.ts`) and leaves `dev.db` alone.
