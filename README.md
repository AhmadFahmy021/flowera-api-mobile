<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

This project — **Flowera API** — is built on top of the NestJS framework, using **TypeORM** as the ORM layer and **Supabase (PostgreSQL)** as the database engine.

## Project setup

```bash
$ pnpm install
```

## Environment Variables

Create a `.env` file in the project root.

Recommended (Supabase): copy the connection string from the dashboard — **Project Settings → Database → Connection string → URI** — and paste it into `DATABASE_URL`:

```env
DATABASE_URL=postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres
DB_SCHEMA=public
DB_POOL_MAX=10
DB_CONNECT_TIMEOUT=10000
```

`DATABASE_URL` takes precedence; TLS is enabled automatically when it is set. Set `DB_SSL=false` explicitly to turn it off (e.g. a `DATABASE_URL` pointing at a local server without TLS), or `DB_SSL=true` to force it on. The individual `DB_*` variables are the fallback (local PostgreSQL or any non-pooled Postgres):

```env
DB_HOST=127.0.0.1
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD="your_password"
DB_DATABASE=flowera
DB_SSL=false
```

> Wrap the password in quotes if it contains special characters (e.g. `#`).
> Supabase distinguishes two poolers: **session pooler / direct (port 5432)** — required for `migration:run`, because a migration needs one continuous session — and **transaction pooler (port 6543)** — suitable for the API runtime. Using 6543 for migrations fails on prepared statements.

### Supabase Cloud (hosted project)

This API talks to Postgres directly (`pg` + TypeORM), so it only needs the **database connection string** — not the API keys from the dashboard's "Connect" panel.

1. Dashboard → **Project Settings → Database → Connection string → URI**.
2. Choose the host for the job:

| Purpose | Host | Port | Username |
| --- | --- | --- | --- |
| `pnpm typeorm migration:run` | `aws-0-<region>.pooler.supabase.com` (session pooler) | `5432` | `postgres.<project-ref>` |
| API runtime | `aws-0-<region>.pooler.supabase.com` (transaction pooler) | `6543` | `postgres.<project-ref>` |
| Direct (IPv6 only) | `db.<project-ref>.supabase.co` | `5432` | `postgres` |

3. The password is the project's **Database password** (Project Settings → Database; reset it there if lost). Percent-encode characters that are illegal in a URL (`@` → `%40`, `#` → `%23`), or use the `DB_PASSWORD` fallback which takes the raw value.
4. Paste the URI into `DATABASE_URL`, run the migration against port `5432`, then start the API (`6543` is fine at runtime).
5. Recent projects are IPv6-only on the direct host. If your network has no IPv6 route, use the session pooler (IPv4).

> `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `SUPABASE_JWKS_URL` from the dashboard's Connect panel set up the Supabase JS/Edge SDK (REST + RLS). They play no part in TypeORM connections and are ignored by this API.

## Compile and run the project

```bash
# development
$ pnpm run start

# watch mode
$ pnpm run start:dev

# production mode
$ pnpm run start:prod
```

## Database Migrations (TypeORM + PostgreSQL)

This project uses TypeORM migrations as the schema source of truth (`synchronize: false`). Entities are centralized under `src/database/entities/`; migrations live in `src/database/migrations/`.

Generate a new migration based on entity changes:

```bash
$ pnpm migration:generate --name=NamaMigration
```

Run all pending migrations (use the **session pooler / direct** connection, port 5432):

```bash
$ pnpm typeorm migration:run
```

Revert the last executed migration:

```bash
$ pnpm typeorm migration:revert
```

### PostgreSQL / Supabase notes

- Booleans are native: `@Column({ type: 'boolean', default: true })`. The API serializes them as JSON `true`/`false` (the old MySQL `tinyint` returned `1`/`0`).
- `pg` returns `numeric` as a **string**. Rating columns (`PRODUCT.RATING`, `STORE.RATING`) are `numeric(2,1)` with `decimalNumberTransformer` so the JSON contract stays a `number`.
- `text` has no length limit in Postgres; `varchar` lengths are kept only where the DTO/entity validates them.
- Soft deletes use `@DeleteDateColumn({ name: 'DELETED_AT' })`.
- Table and column identifiers are UPPERCASE (`"USERS"`, `"ID"`, ...). TypeORM quotes them automatically, but any manual SQL — psql, Supabase SQL editor, pgAdmin — must quote them too: `SELECT * FROM "USERS";` without quotes Postgres folds to lowercase and reports *relation does not exist*.
- `@UpdateDateColumn` is maintained by TypeORM on save. Postgres has no `ON UPDATE CURRENT_TIMESTAMP`, so raw SQL `UPDATE` statements will not bump `UPDATED_AT` — set it explicitly (`SET "UPDATED_AT" = now()`).
- Timestamps are `timestamp without time zone` (the closest match to MySQL `datetime`); `now()` defaults come from Postgres' session time zone.
- Connection pooling is intentionally small (`DB_POOL_MAX`, default 10) because Supabase plans cap concurrent connections.

## Project Structure

```
src/
├── database/
│   ├── entities/        # All TypeORM entities (centralized)
│   ├── migrations/      # Generated migration files
│   ├── transformers/    # Column value transformers (numeric -> number)
│   └── data-source.ts   # TypeORM DataSource configuration
├── user/
│   ├── dto/
│   ├── user.controller.ts
│   ├── user.module.ts
│   └── user.service.ts
├── app.module.ts
└── main.ts
```

## Run tests

```bash
# unit tests
$ pnpm run test

# e2e tests
$ pnpm run test:e2e

# test coverage
$ pnpm run test:cov
```

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ pnpm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).
