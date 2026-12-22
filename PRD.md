# Mediateka: Product Requirements

## Product

Mediateka is a REST API for keeping a personal list of books, movies, series and games. It is for people who want to track what they plan to read, watch or play, what they are on now, and what they have finished, with a rating. Each user sees only their own list. There is no frontend; clients call the API over HTTP.

## Features

- **Account**: register with email and password, log in, log out, see the current user. Login is kept by a session cookie.
- **Media list**: create, read, update and delete media items.
- **Browse**: list your items newest first or by rating, filter by status and type, paginate.

## Domain

A **media item** has a title, a type, a status, an optional rating and an optional completion date (`completedAt`).

- Types: `book`, `movie`, `series`, `game`.
- Statuses: `planned`, `in_progress`, `completed`. No other statuses are planned.

## Business rules

### Accounts and sessions

1. An email belongs to one account. Emails are compared in lower case. Registering a taken email fails with 409.
2. A password has at least 8 characters and at most 72 bytes in UTF-8 (72 Latin or 36 Cyrillic letters), because bcrypt ignores the rest. The maximum is checked only at registration, so users who registered before the limit can still log in.
3. A failed login gives the same 401 answer for an unknown email and for a wrong password.
4. Registering logs the user in.
5. A session lasts 7 days. Logging out ends the current session.

### Ownership

6. A user can see and change only their own items. Another user's item answers 404, the same as a missing item.

### Media items

7. A title is 1-100 characters after trimming. Titles do not have to be unique: the same title can appear more than once, with the same or a different type.
8. A new item is `planned` unless the client sends a status.
9. Any status can change to any other status.
10. A rating is a whole number from 1 to 5, and only a `completed` item can have one. Sending a rating for an item that is not completed fails with 400.
11. A `completed` item can have no rating. The client can remove a rating by sending `rating: null`; the item stays `completed`.
12. When an item becomes `completed`, it gets a completion date.
13. The client can set `completedAt`. The date cannot be in the future.
14. Sending `completedAt` for an item that is not `completed` moves the item to `completed`.
15. When an item leaves `completed`, its rating and completion date are cleared.
16. A business-rule violation answers 400 in the same format as a validation error: `{ message, errors: { field: [messages] } }`.

### List

17. The list is sorted newest first by default. It can be filtered by one status, by one type, or by both; with both, an item must match both. An empty or unknown status or type fails with 400. The client can sort it by rating instead, highest first (default) or lowest first; items without a rating always come last, and items with equal ratings are newest first. A direction without sorting by rating fails with 400.
18. `page` starts at 1. `perPage` is 1-100, default 20. A page past the end returns 200 with an empty `items` list and the real totals.

## Current state of the code

Rules 11, 13 and 14 are decided but not built yet. Today the API rejects `rating: null`, has no `completedAt` input, and always sets the completion date to the current time.

The type filter in rule 17 is decided but not built yet (`specs/filter-by-type.md`). Today the API ignores `type` in the list query.

## Later

- Search by title.
- Sort the list by other fields (title, completion date).

## Open questions

- A request sends `completedAt` together with an explicit `status` of `planned` or `in_progress`. Which wins, or is it a 400?
- Can the client change `completedAt` on an item that is already `completed`?
- Can a rating be kept when an item moves from `completed` to another status and back? Today it is lost (rule 15).
- Should unknown query parameters fail with 400, like unknown body fields do? Today they are ignored.
- Password rules: is there a complexity rule? Should email be trimmed before validation?
- Sessions: should a session be extended on activity? Is there a limit on sessions per user, a "log out everywhere", a password change or account deletion?
