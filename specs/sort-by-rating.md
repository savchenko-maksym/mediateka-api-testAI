# Spec: Sort the media list by rating

Roadmap task: "Sort the media list by rating". Sources: `PRD.md` and the product owner's answers of 2026-12-22 and 2026-12-23.

## Goal

A user can see their media list ordered by their own ratings, best first or worst first.

## Behavior

"Newest first" means the default order of the list (`PRD.md`, rule 17).

Done when:

1. `GET /media?sortBy=rating` returns the list sorted by rating. `rating` is the only value of `sortBy`.
2. `sortOrder` sets the direction: `desc` is highest first, `asc` is lowest first. Without `sortOrder`, the order is `desc`.
3. Items without a rating come after all rated items, in both directions.
4. Items with the same rating are newest first, in both directions. Items without a rating are also newest first among themselves.
5. Sorting keeps every item in the list: `totalItems` and `totalPages` are the same as without sorting.
6. Sorting works together with the status filter and pagination. The whole filtered list is sorted first, then split into pages.
7. `sortOrder` without `sortBy` answers 400 with this body:

   ```json
   {
     "message": "sortOrder: sortOrder works only together with sortBy",
     "errors": { "sortOrder": ["sortOrder works only together with sortBy"] }
   }
   ```

8. Any other value of `sortBy` or `sortOrder` answers 400 in the validation error format (`PRD.md`, rule 16), with the error under that parameter.
9. A request with neither `sortBy` nor `sortOrder` returns the list newest first, as before. This is the only way to request the default order.

## Edge cases

- **Status filter `planned` or `in_progress`**: these items have no rating (`PRD.md`, rule 10), so sorting by rating answers 200 with the items newest first.
- **`completed` items without a rating** (`PRD.md`, rule 11): they come after the rated items, among the other items without a rating.
- **No rated items in the list**: the answer is 200 with the items newest first.
- **Same rating across a page boundary**: with an unchanged list, going through all pages shows every item exactly once.
- **Page past the end**: the answer is 200 with an empty `items` list and the real totals (`PRD.md`, rule 18).
- **Another user's items**: they never appear in the sorted list (`PRD.md`, rule 6).

## Out of scope

- Sorting by title, completion date or any other field.
- Sorting by several fields at once.
- Filtering by type (a separate roadmap task) or by rating.
- Changing the default order of the list.
- Removing a rating with `rating: null` (`PRD.md`, rule 11, not built yet).
- Answering 400 to unknown query parameters. They stay ignored.

## Open questions

None. All questions were answered by 2026-12-23.
