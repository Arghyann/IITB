# AI usage

**Tools:** Claude Code (Anthropic's CLI coding agent) was used for planning, writing the Django API, the React UI,
the Playwright tests and these documents.

**What it did:** proposed the architecture and data model, generated code for both repositories, wrote the seed
command, the API unit tests and the Playwright suite, and drafted this documentation.

**How the output was checked**
- The API's 14 Django tests pass (`python manage.py test`): role matrix, load/unload validation and conflicts,
  seed idempotency, admin protections.
- A fresh SQLite database was migrated and seeded twice; the second run created no duplicates.
- The Playwright suite (11 tests) was run twice against the live UI and API on a fresh DB; both runs passed.
- The mobile layout was inspected in a 375 px viewport screenshot.
- Concrete corrections made along the way: the first `npm install` failed on a peer-dependency conflict
  (`@vitejs/plugin-react` required Vite 8) and was fixed by upgrading Vite rather than forcing the install; the UI's
  error parser was adjusted to the API's actual error shape (`detail` plus a top-level `field`) so the
  occupied-location error lands on the correct form field.

**Remaining uncertainty**
- The hosted deployment, Postgres behaviour, and Django versions other than 6.0 have not been tested.

<!-- Author: edit this file to reflect your own review and understanding before submitting. -->
