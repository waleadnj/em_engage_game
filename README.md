# Osprey Quest

A college exploration game for prospective students: short trails of readings, videos, and trivia, joined by flights the player steers, with points, levels, and badges. Staff write the trails on the site.

**Status: proof of concept.** For testing with fictional data only. It is not ready for real students, and it does not connect to Slate.

## Try it in your browser

Nothing to install. You need a GitHub account with access to this repository.

1. Choose **Code**, then **Codespaces**, then **Create codespace**.
2. Wait for the terminal at the bottom to say `Osprey Quest is ready`. The first start takes a few minutes.
3. Open the link it shows. Only you can open it while you're signed in to GitHub.

Sample accounts are listed in the next section. Confirmation emails appear at `/dev/outbox` on the same site.

Personal accounts include free Codespaces time each month. When you finish, stop the codespace at https://github.com/codespaces, and delete it once you no longer need it.

## Try it with Docker

You need [Docker Desktop](https://www.docker.com/products/docker-desktop/) and a copy of this repository.

```bash
docker compose up --build
```

The first start takes a few minutes. When it says `Ready`, open http://localhost:3000. Press Ctrl+C to stop. Your progress is kept.

Create your own account, or use a sample one. The password for all of them is `quest-local-only`.

| Email | Role |
|---|---|
| student@example.test | Student |
| parent@example.test | Parent |
| writer@example.test | Writer: creates trails and sends them for review |
| publisher@example.test | Publisher: also approves and publishes, and edits stages |
| admin@example.test | Administrator: also manages people |

No email is really sent. Confirmation links appear at http://localhost:3000/dev/outbox.

## Put it on a server

Follow [Putting Osprey Quest, and other sites, on a server](docs/server-guide.md). It is for a demonstration with sample accounts.

## Develop

You need Node 22.12 or later and PostgreSQL 16.

1. Copy `.env.example` to `.env` and fill it in.
2. Run `npm ci`, then `npm run db:migrate`, then `npm run db:seed`.
3. Run `npm run dev`.

| Command | Purpose |
|---|---|
| `npm run lint` and `npm run typecheck` | Code checks |
| `npm test` | Rule and database tests. Needs an empty database named `college_quest_test`, or set `TEST_DATABASE_URL` |
| `npm run build && npm run test:e2e` | Browser tests. Needs a database named `college_quest_e2e`, or set `E2E_DATABASE_URL`. Run `npx playwright install chromium` once first |
| `npm run content:starter` | Prepares a new site with starting levels, badges, and campus places as drafts. Add `-- --samples` for sample trails too |
| `npm run sample:accounts -- on` or `off` | Opens or closes the sample accounts on a demonstration site. Reads their password from standard input |
| `npm run email:test -- <email>` | Sends a test email |
| `npm run admin:grant -- <email> <role>` | Gives an existing account a staff role |

## Not included yet

Scheduled trails and an audit log page.

## Documentation

- [Putting it on a server](docs/server-guide.md)
- [Writing trails](docs/admin-guide.md)
- [Campus map: places, sources, and how to change them](docs/campus-map.md)
- [Architecture and plan](docs/architecture.md)
- [Data dictionary](docs/data-dictionary.md)
- [Security and privacy](docs/security-and-privacy.md)
- [Accessibility: what was checked, and what people still need to check](docs/accessibility.md)
- [Event taxonomy](docs/event-taxonomy.md)
- [Slate integration plan](docs/slate-integration-plan.md)
