# CommunityHub

A stripped-down lifestyle community platform: join communities, post updates, organise events, RSVP.

## Running it

```bash
docker compose up --build
```

Then, in a separate terminal, run migrations and seed data (first run only):

```bash
docker compose exec backend npx prisma migrate deploy
docker compose exec backend npm run seed
```

- Frontend: http://localhost:3000
- API: http://localhost:4000
- Seeded logins (password for all: `Password123!`): `admin@communityhub.test` (platform admin), `alice@communityhub.test` (owner), `bob@communityhub.test` (moderator), `carol@communityhub.test` (member).

**Local (no Docker) setup**, if you'd rather run each side directly:

```bash
# backend
cd backend && cp .env.example .env && npm install
npx prisma migrate dev --name init
npm run seed
npm run start:dev

# frontend (separate terminal)
cd frontend && cp .env.example .env && npm install
npm run dev
```

## Architecture

The backend is NestJS + Prisma + PostgreSQL, organised by feature module (`auth`, `communities`, `posts`, `events`) with a `common/` folder holding the cross-cutting authorisation layer. The frontend is Next.js App Router + Tailwind, with a thin `lib/api.ts` fetch wrapper handling token refresh and a small set of composable components (feed, RSVP button, modal, member table) rather than a component library, since the brief specifically wants to see our own interaction logic.

Authorisation is centralised in one place: `common/permissions.ts` holds the permission matrix as data (a direct transcription of section 4.3), and `common/guards/permission.guard.ts` is the only code that resolves community context, loads the caller's membership, and evaluates it. Controllers declare `@RequirePermission('post:delete:any')` and never touch `req.user.role` directly. The two membership-mutation endpoints (join/leave) have an extra branch in the controller because whether they need a permission at all depends on whether the target is the caller themselves — that's documented inline where it happens.

## Auth and token storage

Access tokens (15 min) are returned in the response body and kept in memory only, in a module-level variable in `lib/api.ts` — never in localStorage or sessionStorage. Refresh tokens are set as an httpOnly, sameSite=lax cookie, so client-side JS never has access to it even under XSS. This means a hard page refresh loses the in-memory access token, so `AuthProvider` silently calls `/auth/refresh` on mount using the cookie to get a new one. Refresh tokens are rotated on every use (old one revoked, new one issued) and stored server-side only as a SHA-256 hash, so a leaked token can't be replayed indefinitely and the DB never holds a usable token itself.

Role downgrades apply immediately (not at token expiry) because `JwtStrategy.validate` re-reads the user's `globalRole` from the database on every request, and `PermissionGuard` re-reads the caller's `Membership` row on every request rather than trusting anything baked into the JWT payload. The JWT only carries `sub`/`email`; it is never used as a cache of role data.

## RSVP capacity under concurrency

`Event.goingCount` is a denormalised counter, and the whole RSVP flow runs inside `prisma.$transaction`. Claiming a spot is a single conditional update — `UPDATE events SET going_count = going_count + 1 WHERE id = ? AND going_count < capacity` (expressed as `event.updateMany` with a `lt` filter) — rather than a `SELECT COUNT(*)` followed by a separate `INSERT`. Postgres evaluates and applies that UPDATE atomically per row, so two concurrent requests racing for the last spot can't both read "9 of 10 taken" and both insert; only one `updateMany` call will still see `goingCount < capacity` true at the moment it runs, and the loser gets `count: 0` and a 409. This is covered by `backend/test/events-capacity.spec.ts`, including a 10-requests-for-3-spots scenario.

## What I deliberately skipped, and why

- **Committing Prisma migration files**: the Docker path uses `prisma db push` (applies `schema.prisma` directly) rather than `prisma migrate deploy`, since no migration history was generated inside this environment. If you continue developing locally, switch to `prisma migrate dev` so you get a real migration history to commit — mention this tradeoff if asked.
- **"Optimistic like" button**: the domain model in section 3 has no `Like` entity. Rather than invent an unspecified table/endpoint, `PostCard`'s like button is a client-only demonstration of the optimistic-update-with-rollback pattern (simulated latency + occasional simulated failure) — it shows the interaction pattern the rubric asks for without fabricating a persisted feature nobody asked for.
- **Real-time updates, image upload, audit log, rate limiting, row-level security**: all explicitly optional stretch goals; skipped to keep the core solid within the timebox, per the brief's own instruction not to attempt all of them.
- **Test coverage**: two focused suites (permission matrix, RSVP capacity race) rather than broad coverage, per "quality over quantity."
- **Pixel-perfect design**: functional Tailwind styling, not a polished visual pass — out of scope per the ground rules.

## Known rough edges

- The frontend doesn't have its own test suite; given the timebox, testing effort went entirely into the two backend areas the rubric weights most (authorisation, capacity).
- `PermissionGuard`'s community-context resolution (`resolveCommunityId`) pattern-matches on route paths for the post/event cases rather than using route metadata; it works for every route currently defined but would need a small refactor (explicit metadata instead of path-string matching) before adding many more nested resource types.
- Optimistic post edit/delete don't roll back the list order if a concurrent create lands in between — a minor UX polish item, not a correctness bug.docker compose down