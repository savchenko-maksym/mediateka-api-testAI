# Spec: Filter the media list by type

Roadmap task: "Filter the media list by type". Sources: `PRD.md` and the product owner's answers of 2026-12-23.

## Goal

A user can see only the books, movies, series or games in their media list.

## Behavior

Done when:

1. `GET /media?type=book` returns only the user's items of that type. The values of `type` are `book`, `movie`, `series` and `game`.
2. A request takes one type. A request with `type` given more than once answers 400.
3. A request without `type` returns items of all types, as before.
4. `type` works together with the status filter: an item must match both.
5. `type` works together with sorting by rating and pagination. The list is filtered first, then sorted, then split into pages.
6. `totalItems` and `totalPages` count only the filtered items.
7. Any other value of `type` answers 400 in the validation error format (`PRD.md`, rule 16), with the error under `type`.

## Edge cases

- **Empty value** (`?type=`): the answer is 400, not the full list.
- **Unknown value** (`?type=podcast`): the answer is 400.
- **Different letter case** (`?type=Book`): the answer is 400. Values are case-sensitive.
- **No matching items**: the answer is 200 with an empty `items` list and `totalItems: 0`.
- **Page past the end**: the answer is 200 with an empty `items` list and the real totals of the filtered list (`PRD.md`, rule 18).
- **Another user's items**: they never appear in the filtered list or its totals (`PRD.md`, rule 6).

## Out of scope

- Filtering by several types in one request.
- Excluding a type ("everything except games").
- Item counts per type in the response.
- Searching by title.
- New media types.
- Answering 400 to unknown query parameters. They stay ignored, so `?typ=book` returns the full list.

## Open questions

None. All questions were answered by 2026-12-23.
