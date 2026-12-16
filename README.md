# SUH Tech Backend API

REST API + admin backend for the SUH Tech website. Every piece of website content (banners, pages, blogs, services, portfolio, testimonials, FAQs, jobs, settings, media) is managed from the admin panel through this API - nothing needs to be hardcoded on the frontend.

**Stack:** Node.js · Express 4 · MongoDB (Mongoose) · JWT · bcrypt · Multer · express-validator · helmet · CORS · express-rate-limit

## Quick start

```bash
cd backend
npm install
cp .env.example .env          # then edit MONGODB_URI, JWT_SECRET, CORS_ORIGINS, ADMIN_*
npm run seed                  # creates the default admin + empty settings
npm run seed:sample           # (optional) same + sample content for frontend development
npm run dev                   # http://localhost:5000  (npm start for production)
```

- Health check: `GET /health`
- API base URL: `http://localhost:5000/api/v1`
- Postman: import [`docs/SUHTech-API.postman_collection.json`](docs/SUHTech-API.postman_collection.json), run **Admin → Auth → Admin Login** once, and the token is stored automatically.
- Tests: `npm run test:smoke` runs ~115 end-to-end checks against an in-memory MongoDB (no setup needed).
- Regenerate the docs after changing endpoints: edit `docs/resources.js` / `scripts/generate-docs.js`, then `npm run docs`.

## Environment variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `MONGODB_URI` | yes | - | Mongo connection string, e.g. `mongodb://127.0.0.1:27017/suhtech` or an Atlas URI |
| `JWT_SECRET` | yes | - | Long random string used to sign tokens |
| `JWT_EXPIRES_IN` | no | `1d` | Token lifetime (`15m`, `12h`, `7d`...) |
| `PORT` | no | `5000` | HTTP port |
| `BASE_URL` | no | `http://localhost:PORT` | Public URL of this API; used to build absolute upload URLs (`media.url`) |
| `CORS_ORIGINS` | no | - | Comma-separated allowed origins (website + admin panel). Requests with no `Origin` (Postman/curl) are always allowed |
| `TRUST_PROXY` | no | `0` | Set `1` behind Nginx/Render/Heroku so rate limiting sees real client IPs |
| `UPLOAD_DIR` | no | `uploads` | Where uploaded files are stored (serve/persist this folder in production) |
| `MAX_FILE_SIZE_MB` | no | `5` | Max upload size per file |
| `ADMIN_NAME` / `ADMIN_EMAIL` / `ADMIN_PASSWORD` | seed only | `admin@suhtech.in` / `ChangeMe@123` | Credentials created by `npm run seed`. **Change the password after first login.** |

## Conventions (read this first)

**Success** - always `{ success, message, data }`:
```json
{ "success": true, "message": "Blog created", "data": { "id": "65f1...", "title": "..." } }
```

**List endpoints** - `data` is `{ items, pagination }`:
```json
{ "success": true, "message": "Blog list fetched",
  "data": { "items": [ ... ], "pagination": { "total": 42, "page": 1, "limit": 10, "pages": 5 } } }
```

**Errors** - always `{ success: false, message, errors? }`:

| Status | Meaning | Example |
|---|---|---|
| 400 | Bad request (bad file type, wrong current password, malformed JSON) | `{ "success": false, "message": "Malformed JSON body" }` |
| 401 | Missing / invalid / expired / revoked token | `{ "success": false, "message": "Authentication required. Send \"Authorization: Bearer <token>\"" }` |
| 403 | Forbidden (CORS origin, disabled account) | |
| 404 | Not found (also: public item that is inactive) | `{ "success": false, "message": "Blog not found" }` |
| 409 | Duplicate (e.g. unique field) | |
| 422 | Validation failed | `{ "success": false, "message": "Validation failed", "errors": [ { "field": "title", "message": "title is required" } ] }` |
| 429 | Rate limited | |
| 500 | Server error | |

**Auth** - `Authorization: Bearer <token>` on every `/admin/*` route except `POST /admin/auth/login`. Logout and password change revoke all earlier tokens.

**Every content module** (heroes, pages, blogs, services, portfolio, testimonials, faqs, jobs) exposes the same admin endpoints:
`GET /` list · `POST /` create · `GET /:id` · `PUT /:id` (partial) · `PATCH /:id/status` (toggle `isActive`) · `DELETE /:id`.

**List query params** - `page`, `limit` (max 100), `search`, `sortBy`, `order=asc|desc`, `from`/`to` (admin, createdAt range), plus per-module filters (listed under each endpoint). Unknown filters are ignored.

**Images** - upload via `POST /admin/media/upload`, then save the returned `url` (or `path`) in any image field (`coverImage`, `logo`, `thumbnail`...). Files are served from `/uploads/<filename>`.

**Slugs** - blogs, services, portfolio, jobs and pages get a unique `slug` generated from the title (or send your own). Public detail endpoints take the slug, e.g. `GET /public/blogs/why-nextjs`.

**Active/inactive** - the admin sees everything; public endpoints return only `isActive: true`. Blogs start inactive (draft). Enquiries use `isRead` instead of `isActive`.

## Project structure

```
backend/
├── server.js                 # DB connect + listen + graceful shutdown
├── src/
│   ├── app.js                # helmet, CORS, rate limit, parsers, routes, error handling
│   ├── config/               # env.js (validated env), db.js
│   ├── models/               # Mongoose schemas (+ plugins: slug, toJSON)
│   ├── controllers/          # crud.factory.js (shared CRUD) + custom controllers
│   ├── validators/           # builder.js + specs.js (field rules per module)
│   ├── routes/admin/         # /api/v1/admin/*  (JWT)
│   ├── routes/public/        # /api/v1/public/* (open, read-only + forms)
│   ├── middlewares/          # auth, validate, errorHandler, upload, rateLimiters
│   └── utils/                # ApiError, asyncHandler, response, slugify, apiFeatures
├── scripts/                  # seed.js, generate-docs.js, smoke-test.js
└── docs/                     # Postman collection + API.md (generated)
```

**Adding a new module:** model → entry in `controllers/modules.js` → rules in `validators/specs.js` → one `router.use(...)` line in `routes/admin/index.js` and `routes/public/index.js`.

## Security notes

helmet headers · CORS allow-list · rate limits (300 req/15 min global, 10 logins/15 min, 10 form posts/hour) · bcrypt (cost 12) · Mongo operator injection stripped · request bodies capped at 1 MB · uploads restricted to an allow-list of MIME types with server-generated filenames (SVG/HTML rejected) · contact-form honeypot · admin responses never include password hashes.

## API reference

Also available as [`docs/API.md`](docs/API.md) and as the Postman collection.

<!-- API:START -->

_88 endpoints. Generated by `npm run docs` - do not edit by hand._

### 🔒 Admin APIs  (`/api/v1/admin/...`, JWT required except login)

#### Auth

<details>
<summary><code>POST</code> <code>/api/v1/admin/auth/login</code> - Admin Login</summary>

Returns a JWT. Send it on every other admin request as `Authorization: Bearer <token>`. Rate limited to 10 attempts / 15 min.

**Auth:** none

**Request body**

```json
{
  "email": "admin@suhtech.in",
  "password": "ChangeMe@123"
}
```

**Response 200**

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIs...",
    "tokenType": "Bearer",
    "expiresIn": "1d",
    "admin": {
      "id": "65f1c0a0e4b0a1b2c3d4e5f0",
      "name": "SUH Tech Admin",
      "email": "admin@suhtech.in",
      "role": "superadmin",
      "isActive": true,
      "lastLoginAt": "2026-01-15T10:30:00.000Z",
      "createdAt": "2026-01-15T10:30:00.000Z",
      "updatedAt": "2026-01-15T10:30:00.000Z"
    }
  }
}
```

**Response 401**

```json
{
  "success": false,
  "message": "Invalid email or password"
}
```

</details>

<details>
<summary><code>GET</code> <code>/api/v1/admin/auth/me</code> - Get My Profile</summary>

Current admin profile (also use it to validate a stored token on page load).

**Auth:** Bearer token required

**Response 200**

```json
{
  "success": true,
  "message": "Profile fetched",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f0",
    "name": "SUH Tech Admin",
    "email": "admin@suhtech.in",
    "role": "superadmin",
    "isActive": true,
    "lastLoginAt": "2026-01-15T10:30:00.000Z",
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

</details>

<details>
<summary><code>PUT</code> <code>/api/v1/admin/auth/me</code> - Update My Profile</summary>

**Auth:** Bearer token required

**Request body**

```json
{
  "name": "New Name",
  "email": "new@suhtech.in"
}
```

**Response 200**

```json
{
  "success": true,
  "message": "Profile updated",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f0",
    "name": "SUH Tech Admin",
    "email": "admin@suhtech.in",
    "role": "superadmin",
    "isActive": true,
    "lastLoginAt": "2026-01-15T10:30:00.000Z",
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

</details>

<details>
<summary><code>PUT</code> <code>/api/v1/admin/auth/change-password</code> - Change Password</summary>

Min 8 characters. All existing tokens are revoked and a **new token is returned** - store it.

**Auth:** Bearer token required

**Request body**

```json
{
  "currentPassword": "ChangeMe@123",
  "newPassword": "NewStr0ng@Pass"
}
```

**Response 200**

```json
{
  "success": true,
  "message": "Password changed. Use the new token from now on.",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIs...",
    "tokenType": "Bearer",
    "expiresIn": "1d",
    "admin": {
      "id": "65f1c0a0e4b0a1b2c3d4e5f0",
      "name": "SUH Tech Admin",
      "email": "admin@suhtech.in",
      "role": "superadmin",
      "isActive": true,
      "lastLoginAt": "2026-01-15T10:30:00.000Z",
      "createdAt": "2026-01-15T10:30:00.000Z",
      "updatedAt": "2026-01-15T10:30:00.000Z"
    }
  }
}
```

</details>

<details>
<summary><code>POST</code> <code>/api/v1/admin/auth/logout</code> - Admin Logout</summary>

Revokes every token issued to this admin (the frontend should also delete its stored token).

**Auth:** Bearer token required

**Response 200**

```json
{
  "success": true,
  "message": "Logged out successfully",
  "data": null
}
```

</details>

#### Dashboard

<details>
<summary><code>GET</code> <code>/api/v1/admin/dashboard</code> - Dashboard Stats</summary>

Counts for every module, lead breakdown by status, leads per month (last 6) and the 5 newest enquiries.

**Auth:** Bearer token required

**Response 200**

```json
{
  "success": true,
  "message": "Dashboard stats fetched",
  "data": {
    "content": {
      "blogs": {
        "total": 12,
        "active": 9,
        "inactive": 3
      },
      "services": {
        "total": 6,
        "active": 6,
        "inactive": 0
      },
      "...": "..."
    },
    "leads": {
      "total": 40,
      "new": 8,
      "unread": 5,
      "byStatus": {
        "New": 8,
        "Qualified": 12
      },
      "monthly": [
        {
          "year": 2026,
          "month": 1,
          "leads": 14
        }
      ],
      "recent": []
    }
  }
}
```

</details>

#### Hero / Banners

<details>
<summary><code>GET</code> <code>/api/v1/admin/heroes</code> - List Hero / Banners</summary>

Paginated list (includes inactive items).

**Auth:** Bearer token required

**Query params**

| Param | Description |
|---|---|
| `page` | Page number (default 1) |
| `limit` | Items per page (default 10, max 100) |
| `search` | Case-insensitive search in: title, subtitle, badge |
| `sortBy` | Field to sort by, e.g. createdAt, title, sortOrder |
| `order` | asc | desc (default desc) |
| `isActive` | Filter by isActive |
| `placement` | Filter by placement |
| `from / to` | createdAt date range (YYYY-MM-DD) |

**Response 200**

```json
{
  "success": true,
  "message": "Hero list fetched",
  "data": {
    "items": [
      {
        "id": "65f1c0a0e4b0a1b2c3d4e5f1",
        "placement": "home",
        "badge": "Next-Gen IT Solutions",
        "title": "We build fast, scalable web products",
        "subtitle": "Websites, apps and DevOps.",
        "image": "/uploads/hero.jpg",
        "primaryCta": {
          "label": "Get a quote",
          "url": "/contact"
        },
        "secondaryCta": {
          "label": "Our work",
          "url": "/portfolio"
        },
        "stats": [
          {
            "value": "150+",
            "label": "Projects"
          }
        ],
        "sortOrder": 1,
        "isActive": true,
        "createdAt": "2026-01-15T10:30:00.000Z",
        "updatedAt": "2026-01-15T10:30:00.000Z"
      }
    ],
    "pagination": {
      "total": 1,
      "page": 1,
      "limit": 10,
      "pages": 1
    }
  }
}
```

</details>

<details>
<summary><code>POST</code> <code>/api/v1/admin/heroes</code> - Create Hero</summary>

Required fields are validated (422 with a field list on failure).

**Auth:** Bearer token required

**Request body**

```json
{
  "placement": "home",
  "badge": "Next-Gen IT Solutions",
  "title": "We build fast, scalable web products",
  "subtitle": "Websites, apps and DevOps.",
  "image": "/uploads/hero.jpg",
  "primaryCta": {
    "label": "Get a quote",
    "url": "/contact"
  },
  "secondaryCta": {
    "label": "Our work",
    "url": "/portfolio"
  },
  "stats": [
    {
      "value": "150+",
      "label": "Projects"
    }
  ],
  "sortOrder": 1,
  "isActive": true
}
```

**Response 201**

```json
{
  "success": true,
  "message": "Hero created",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f1",
    "placement": "home",
    "badge": "Next-Gen IT Solutions",
    "title": "We build fast, scalable web products",
    "subtitle": "Websites, apps and DevOps.",
    "image": "/uploads/hero.jpg",
    "primaryCta": {
      "label": "Get a quote",
      "url": "/contact"
    },
    "secondaryCta": {
      "label": "Our work",
      "url": "/portfolio"
    },
    "stats": [
      {
        "value": "150+",
        "label": "Projects"
      }
    ],
    "sortOrder": 1,
    "isActive": true,
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

**Response 422**

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    {
      "field": "title",
      "message": "title is required"
    }
  ]
}
```

</details>

<details>
<summary><code>GET</code> <code>/api/v1/admin/heroes/:id</code> - Get Hero</summary>

**Auth:** Bearer token required

**Response 200**

```json
{
  "success": true,
  "message": "Hero fetched",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f1",
    "placement": "home",
    "badge": "Next-Gen IT Solutions",
    "title": "We build fast, scalable web products",
    "subtitle": "Websites, apps and DevOps.",
    "image": "/uploads/hero.jpg",
    "primaryCta": {
      "label": "Get a quote",
      "url": "/contact"
    },
    "secondaryCta": {
      "label": "Our work",
      "url": "/portfolio"
    },
    "stats": [
      {
        "value": "150+",
        "label": "Projects"
      }
    ],
    "sortOrder": 1,
    "isActive": true,
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

**Response 404**

```json
{
  "success": false,
  "message": "Hero not found"
}
```

</details>

<details>
<summary><code>PUT</code> <code>/api/v1/admin/heroes/:id</code> - Update Hero</summary>

Partial update: send only the fields you want to change.

**Auth:** Bearer token required

**Request body**

```json
{
  "placement": "home",
  "badge": "Next-Gen IT Solutions"
}
```

**Response 200**

```json
{
  "success": true,
  "message": "Hero updated",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f1",
    "placement": "home",
    "badge": "Next-Gen IT Solutions",
    "title": "We build fast, scalable web products",
    "subtitle": "Websites, apps and DevOps.",
    "image": "/uploads/hero.jpg",
    "primaryCta": {
      "label": "Get a quote",
      "url": "/contact"
    },
    "secondaryCta": {
      "label": "Our work",
      "url": "/portfolio"
    },
    "stats": [
      {
        "value": "150+",
        "label": "Projects"
      }
    ],
    "sortOrder": 1,
    "isActive": true,
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

</details>

<details>
<summary><code>PATCH</code> <code>/api/v1/admin/heroes/:id/status</code> - Toggle Hero Status</summary>

No body = flip `isActive`. Or send `{ "isActive": true|false }` to set it explicitly.

**Auth:** Bearer token required

**Request body**

```json
{
  "isActive": false
}
```

**Response 200**

```json
{
  "success": true,
  "message": "Hero deactivated",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f1",
    "placement": "home",
    "badge": "Next-Gen IT Solutions",
    "title": "We build fast, scalable web products",
    "subtitle": "Websites, apps and DevOps.",
    "image": "/uploads/hero.jpg",
    "primaryCta": {
      "label": "Get a quote",
      "url": "/contact"
    },
    "secondaryCta": {
      "label": "Our work",
      "url": "/portfolio"
    },
    "stats": [
      {
        "value": "150+",
        "label": "Projects"
      }
    ],
    "sortOrder": 1,
    "isActive": false,
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

</details>

<details>
<summary><code>DELETE</code> <code>/api/v1/admin/heroes/:id</code> - Delete Hero</summary>

**Auth:** Bearer token required

**Response 200**

```json
{
  "success": true,
  "message": "Hero deleted",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f1"
  }
}
```

</details>

#### Pages / Sections

<details>
<summary><code>GET</code> <code>/api/v1/admin/pages</code> - List Pages / Sections</summary>

A page is identified by its `slug` (e.g. `about`, `services`, `privacy-policy`) and holds ordered `sections`; each section has free text plus an `items[]` list (cards, bullets, counters). `content` is a free-form object for page-specific data.

Paginated list (includes inactive items).

**Auth:** Bearer token required

**Query params**

| Param | Description |
|---|---|
| `page` | Page number (default 1) |
| `limit` | Items per page (default 10, max 100) |
| `search` | Case-insensitive search in: title, slug, summary |
| `sortBy` | Field to sort by, e.g. createdAt, title, sortOrder |
| `order` | asc | desc (default desc) |
| `isActive` | Filter by isActive |
| `from / to` | createdAt date range (YYYY-MM-DD) |

**Response 200**

```json
{
  "success": true,
  "message": "Page list fetched",
  "data": {
    "items": [
      {
        "id": "65f1c0a0e4b0a1b2c3d4e5f2",
        "title": "About",
        "slug": "about",
        "summary": "Who we are",
        "bannerImage": "/uploads/about.jpg",
        "sections": [
          {
            "key": "mission",
            "eyebrow": "Our mission",
            "title": "Technology that grows businesses",
            "body": "We are a team of...",
            "sortOrder": 1,
            "isActive": true,
            "items": [
              {
                "title": "Quality",
                "description": "We care.",
                "icon": "star"
              }
            ]
          }
        ],
        "content": {},
        "seo": {
          "metaTitle": "About SUH Tech",
          "metaDescription": "Learn about us"
        },
        "isActive": true,
        "createdAt": "2026-01-15T10:30:00.000Z",
        "updatedAt": "2026-01-15T10:30:00.000Z"
      }
    ],
    "pagination": {
      "total": 1,
      "page": 1,
      "limit": 10,
      "pages": 1
    }
  }
}
```

</details>

<details>
<summary><code>POST</code> <code>/api/v1/admin/pages</code> - Create Page</summary>

Required fields are validated (422 with a field list on failure).

**Auth:** Bearer token required

**Request body**

```json
{
  "title": "About",
  "slug": "about",
  "summary": "Who we are",
  "bannerImage": "/uploads/about.jpg",
  "sections": [
    {
      "key": "mission",
      "eyebrow": "Our mission",
      "title": "Technology that grows businesses",
      "body": "We are a team of...",
      "sortOrder": 1,
      "isActive": true,
      "items": [
        {
          "title": "Quality",
          "description": "We care.",
          "icon": "star"
        }
      ]
    }
  ],
  "content": {},
  "seo": {
    "metaTitle": "About SUH Tech",
    "metaDescription": "Learn about us"
  },
  "isActive": true
}
```

**Response 201**

```json
{
  "success": true,
  "message": "Page created",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f2",
    "title": "About",
    "slug": "about",
    "summary": "Who we are",
    "bannerImage": "/uploads/about.jpg",
    "sections": [
      {
        "key": "mission",
        "eyebrow": "Our mission",
        "title": "Technology that grows businesses",
        "body": "We are a team of...",
        "sortOrder": 1,
        "isActive": true,
        "items": [
          {
            "title": "Quality",
            "description": "We care.",
            "icon": "star"
          }
        ]
      }
    ],
    "content": {},
    "seo": {
      "metaTitle": "About SUH Tech",
      "metaDescription": "Learn about us"
    },
    "isActive": true,
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

**Response 422**

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    {
      "field": "title",
      "message": "title is required"
    }
  ]
}
```

</details>

<details>
<summary><code>GET</code> <code>/api/v1/admin/pages/:id</code> - Get Page</summary>

**Auth:** Bearer token required

**Response 200**

```json
{
  "success": true,
  "message": "Page fetched",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f2",
    "title": "About",
    "slug": "about",
    "summary": "Who we are",
    "bannerImage": "/uploads/about.jpg",
    "sections": [
      {
        "key": "mission",
        "eyebrow": "Our mission",
        "title": "Technology that grows businesses",
        "body": "We are a team of...",
        "sortOrder": 1,
        "isActive": true,
        "items": [
          {
            "title": "Quality",
            "description": "We care.",
            "icon": "star"
          }
        ]
      }
    ],
    "content": {},
    "seo": {
      "metaTitle": "About SUH Tech",
      "metaDescription": "Learn about us"
    },
    "isActive": true,
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

**Response 404**

```json
{
  "success": false,
  "message": "Page not found"
}
```

</details>

<details>
<summary><code>PUT</code> <code>/api/v1/admin/pages/:id</code> - Update Page</summary>

Partial update: send only the fields you want to change.

**Auth:** Bearer token required

**Request body**

```json
{
  "title": "About",
  "slug": "about"
}
```

**Response 200**

```json
{
  "success": true,
  "message": "Page updated",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f2",
    "title": "About",
    "slug": "about",
    "summary": "Who we are",
    "bannerImage": "/uploads/about.jpg",
    "sections": [
      {
        "key": "mission",
        "eyebrow": "Our mission",
        "title": "Technology that grows businesses",
        "body": "We are a team of...",
        "sortOrder": 1,
        "isActive": true,
        "items": [
          {
            "title": "Quality",
            "description": "We care.",
            "icon": "star"
          }
        ]
      }
    ],
    "content": {},
    "seo": {
      "metaTitle": "About SUH Tech",
      "metaDescription": "Learn about us"
    },
    "isActive": true,
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

</details>

<details>
<summary><code>PATCH</code> <code>/api/v1/admin/pages/:id/status</code> - Toggle Page Status</summary>

No body = flip `isActive`. Or send `{ "isActive": true|false }` to set it explicitly.

**Auth:** Bearer token required

**Request body**

```json
{
  "isActive": false
}
```

**Response 200**

```json
{
  "success": true,
  "message": "Page deactivated",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f2",
    "title": "About",
    "slug": "about",
    "summary": "Who we are",
    "bannerImage": "/uploads/about.jpg",
    "sections": [
      {
        "key": "mission",
        "eyebrow": "Our mission",
        "title": "Technology that grows businesses",
        "body": "We are a team of...",
        "sortOrder": 1,
        "isActive": true,
        "items": [
          {
            "title": "Quality",
            "description": "We care.",
            "icon": "star"
          }
        ]
      }
    ],
    "content": {},
    "seo": {
      "metaTitle": "About SUH Tech",
      "metaDescription": "Learn about us"
    },
    "isActive": false,
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

</details>

<details>
<summary><code>DELETE</code> <code>/api/v1/admin/pages/:id</code> - Delete Page</summary>

**Auth:** Bearer token required

**Response 200**

```json
{
  "success": true,
  "message": "Page deleted",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f2"
  }
}
```

</details>

#### Blogs / Articles

<details>
<summary><code>GET</code> <code>/api/v1/admin/blogs</code> - List Blogs / Articles</summary>

Blogs default to `isActive: false` (draft). `publishedAt` is set automatically the first time a blog is activated. Reading a blog via the public slug endpoint increments `views`.

Paginated list (includes inactive items).

**Auth:** Bearer token required

**Query params**

| Param | Description |
|---|---|
| `page` | Page number (default 1) |
| `limit` | Items per page (default 10, max 100) |
| `search` | Case-insensitive search in: title, excerpt, author, tags, category |
| `sortBy` | Field to sort by, e.g. createdAt, title, sortOrder |
| `order` | asc | desc (default desc) |
| `isActive` | Filter by isActive (false = draft) |
| `category` | Filter by category |
| `author` | Filter by author |
| `isFeatured` | Filter by isFeatured |
| `tags` | Filter by tags |
| `from / to` | createdAt date range (YYYY-MM-DD) |

**Response 200**

```json
{
  "success": true,
  "message": "Blog list fetched",
  "data": {
    "items": [
      {
        "id": "65f1c0a0e4b0a1b2c3d4e5f3",
        "title": "Why Next.js?",
        "excerpt": "A short intro",
        "content": "<p>Full HTML content</p>",
        "coverImage": "/uploads/cover.jpg",
        "category": "Development",
        "tags": [
          "nextjs",
          "react"
        ],
        "author": "SUH Tech Team",
        "isFeatured": false,
        "seo": {
          "metaTitle": "Why Next.js?"
        },
        "isActive": true,
        "slug": "why-next-js",
        "createdAt": "2026-01-15T10:30:00.000Z",
        "updatedAt": "2026-01-15T10:30:00.000Z"
      }
    ],
    "pagination": {
      "total": 1,
      "page": 1,
      "limit": 10,
      "pages": 1
    }
  }
}
```

</details>

<details>
<summary><code>POST</code> <code>/api/v1/admin/blogs</code> - Create Blog</summary>

Required fields are validated (422 with a field list on failure).

**Auth:** Bearer token required

**Request body**

```json
{
  "title": "Why Next.js?",
  "excerpt": "A short intro",
  "content": "<p>Full HTML content</p>",
  "coverImage": "/uploads/cover.jpg",
  "category": "Development",
  "tags": [
    "nextjs",
    "react"
  ],
  "author": "SUH Tech Team",
  "isFeatured": false,
  "seo": {
    "metaTitle": "Why Next.js?"
  },
  "isActive": true
}
```

**Response 201**

```json
{
  "success": true,
  "message": "Blog created",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f3",
    "title": "Why Next.js?",
    "excerpt": "A short intro",
    "content": "<p>Full HTML content</p>",
    "coverImage": "/uploads/cover.jpg",
    "category": "Development",
    "tags": [
      "nextjs",
      "react"
    ],
    "author": "SUH Tech Team",
    "isFeatured": false,
    "seo": {
      "metaTitle": "Why Next.js?"
    },
    "isActive": true,
    "slug": "why-next-js",
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

**Response 422**

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    {
      "field": "title",
      "message": "title is required"
    }
  ]
}
```

</details>

<details>
<summary><code>GET</code> <code>/api/v1/admin/blogs/:id</code> - Get Blog</summary>

**Auth:** Bearer token required

**Response 200**

```json
{
  "success": true,
  "message": "Blog fetched",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f3",
    "title": "Why Next.js?",
    "excerpt": "A short intro",
    "content": "<p>Full HTML content</p>",
    "coverImage": "/uploads/cover.jpg",
    "category": "Development",
    "tags": [
      "nextjs",
      "react"
    ],
    "author": "SUH Tech Team",
    "isFeatured": false,
    "seo": {
      "metaTitle": "Why Next.js?"
    },
    "isActive": true,
    "slug": "why-next-js",
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

**Response 404**

```json
{
  "success": false,
  "message": "Blog not found"
}
```

</details>

<details>
<summary><code>PUT</code> <code>/api/v1/admin/blogs/:id</code> - Update Blog</summary>

Partial update: send only the fields you want to change.

**Auth:** Bearer token required

**Request body**

```json
{
  "title": "Why Next.js?",
  "excerpt": "A short intro"
}
```

**Response 200**

```json
{
  "success": true,
  "message": "Blog updated",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f3",
    "title": "Why Next.js?",
    "excerpt": "A short intro",
    "content": "<p>Full HTML content</p>",
    "coverImage": "/uploads/cover.jpg",
    "category": "Development",
    "tags": [
      "nextjs",
      "react"
    ],
    "author": "SUH Tech Team",
    "isFeatured": false,
    "seo": {
      "metaTitle": "Why Next.js?"
    },
    "isActive": true,
    "slug": "why-next-js",
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

</details>

<details>
<summary><code>PATCH</code> <code>/api/v1/admin/blogs/:id/status</code> - Toggle Blog Status</summary>

No body = flip `isActive`. Or send `{ "isActive": true|false }` to set it explicitly.

**Auth:** Bearer token required

**Request body**

```json
{
  "isActive": false
}
```

**Response 200**

```json
{
  "success": true,
  "message": "Blog deactivated",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f3",
    "title": "Why Next.js?",
    "excerpt": "A short intro",
    "content": "<p>Full HTML content</p>",
    "coverImage": "/uploads/cover.jpg",
    "category": "Development",
    "tags": [
      "nextjs",
      "react"
    ],
    "author": "SUH Tech Team",
    "isFeatured": false,
    "seo": {
      "metaTitle": "Why Next.js?"
    },
    "isActive": false,
    "slug": "why-next-js",
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

</details>

<details>
<summary><code>DELETE</code> <code>/api/v1/admin/blogs/:id</code> - Delete Blog</summary>

**Auth:** Bearer token required

**Response 200**

```json
{
  "success": true,
  "message": "Blog deleted",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f3"
  }
}
```

</details>

#### Services

<details>
<summary><code>GET</code> <code>/api/v1/admin/services</code> - List Services</summary>

Paginated list (includes inactive items).

**Auth:** Bearer token required

**Query params**

| Param | Description |
|---|---|
| `page` | Page number (default 1) |
| `limit` | Items per page (default 10, max 100) |
| `search` | Case-insensitive search in: title, shortDescription, slug, technologies |
| `sortBy` | Field to sort by, e.g. createdAt, title, sortOrder |
| `order` | asc | desc (default desc) |
| `isActive` | Filter by isActive |
| `from / to` | createdAt date range (YYYY-MM-DD) |

**Response 200**

```json
{
  "success": true,
  "message": "Service list fetched",
  "data": {
    "items": [
      {
        "id": "65f1c0a0e4b0a1b2c3d4e5f4",
        "title": "Web Development",
        "shortDescription": "Fast SEO-ready sites",
        "overview": "Long text...",
        "icon": "code",
        "image": "/uploads/web.jpg",
        "outcomes": [
          "Higher conversions"
        ],
        "process": [
          {
            "title": "Discover",
            "description": "We learn your goals"
          }
        ],
        "technologies": [
          "Next.js",
          "Node.js"
        ],
        "pricing": [
          "Starting at ₹25,000"
        ],
        "faqs": [
          {
            "question": "How long?",
            "answer": "3-6 weeks"
          }
        ],
        "sortOrder": 1,
        "isActive": true,
        "slug": "web-development",
        "createdAt": "2026-01-15T10:30:00.000Z",
        "updatedAt": "2026-01-15T10:30:00.000Z"
      }
    ],
    "pagination": {
      "total": 1,
      "page": 1,
      "limit": 10,
      "pages": 1
    }
  }
}
```

</details>

<details>
<summary><code>POST</code> <code>/api/v1/admin/services</code> - Create Service</summary>

Required fields are validated (422 with a field list on failure).

**Auth:** Bearer token required

**Request body**

```json
{
  "title": "Web Development",
  "shortDescription": "Fast SEO-ready sites",
  "overview": "Long text...",
  "icon": "code",
  "image": "/uploads/web.jpg",
  "outcomes": [
    "Higher conversions"
  ],
  "process": [
    {
      "title": "Discover",
      "description": "We learn your goals"
    }
  ],
  "technologies": [
    "Next.js",
    "Node.js"
  ],
  "pricing": [
    "Starting at ₹25,000"
  ],
  "faqs": [
    {
      "question": "How long?",
      "answer": "3-6 weeks"
    }
  ],
  "sortOrder": 1,
  "isActive": true
}
```

**Response 201**

```json
{
  "success": true,
  "message": "Service created",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f4",
    "title": "Web Development",
    "shortDescription": "Fast SEO-ready sites",
    "overview": "Long text...",
    "icon": "code",
    "image": "/uploads/web.jpg",
    "outcomes": [
      "Higher conversions"
    ],
    "process": [
      {
        "title": "Discover",
        "description": "We learn your goals"
      }
    ],
    "technologies": [
      "Next.js",
      "Node.js"
    ],
    "pricing": [
      "Starting at ₹25,000"
    ],
    "faqs": [
      {
        "question": "How long?",
        "answer": "3-6 weeks"
      }
    ],
    "sortOrder": 1,
    "isActive": true,
    "slug": "web-development",
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

**Response 422**

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    {
      "field": "title",
      "message": "title is required"
    }
  ]
}
```

</details>

<details>
<summary><code>GET</code> <code>/api/v1/admin/services/:id</code> - Get Service</summary>

**Auth:** Bearer token required

**Response 200**

```json
{
  "success": true,
  "message": "Service fetched",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f4",
    "title": "Web Development",
    "shortDescription": "Fast SEO-ready sites",
    "overview": "Long text...",
    "icon": "code",
    "image": "/uploads/web.jpg",
    "outcomes": [
      "Higher conversions"
    ],
    "process": [
      {
        "title": "Discover",
        "description": "We learn your goals"
      }
    ],
    "technologies": [
      "Next.js",
      "Node.js"
    ],
    "pricing": [
      "Starting at ₹25,000"
    ],
    "faqs": [
      {
        "question": "How long?",
        "answer": "3-6 weeks"
      }
    ],
    "sortOrder": 1,
    "isActive": true,
    "slug": "web-development",
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

**Response 404**

```json
{
  "success": false,
  "message": "Service not found"
}
```

</details>

<details>
<summary><code>PUT</code> <code>/api/v1/admin/services/:id</code> - Update Service</summary>

Partial update: send only the fields you want to change.

**Auth:** Bearer token required

**Request body**

```json
{
  "title": "Web Development",
  "shortDescription": "Fast SEO-ready sites"
}
```

**Response 200**

```json
{
  "success": true,
  "message": "Service updated",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f4",
    "title": "Web Development",
    "shortDescription": "Fast SEO-ready sites",
    "overview": "Long text...",
    "icon": "code",
    "image": "/uploads/web.jpg",
    "outcomes": [
      "Higher conversions"
    ],
    "process": [
      {
        "title": "Discover",
        "description": "We learn your goals"
      }
    ],
    "technologies": [
      "Next.js",
      "Node.js"
    ],
    "pricing": [
      "Starting at ₹25,000"
    ],
    "faqs": [
      {
        "question": "How long?",
        "answer": "3-6 weeks"
      }
    ],
    "sortOrder": 1,
    "isActive": true,
    "slug": "web-development",
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

</details>

<details>
<summary><code>PATCH</code> <code>/api/v1/admin/services/:id/status</code> - Toggle Service Status</summary>

No body = flip `isActive`. Or send `{ "isActive": true|false }` to set it explicitly.

**Auth:** Bearer token required

**Request body**

```json
{
  "isActive": false
}
```

**Response 200**

```json
{
  "success": true,
  "message": "Service deactivated",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f4",
    "title": "Web Development",
    "shortDescription": "Fast SEO-ready sites",
    "overview": "Long text...",
    "icon": "code",
    "image": "/uploads/web.jpg",
    "outcomes": [
      "Higher conversions"
    ],
    "process": [
      {
        "title": "Discover",
        "description": "We learn your goals"
      }
    ],
    "technologies": [
      "Next.js",
      "Node.js"
    ],
    "pricing": [
      "Starting at ₹25,000"
    ],
    "faqs": [
      {
        "question": "How long?",
        "answer": "3-6 weeks"
      }
    ],
    "sortOrder": 1,
    "isActive": false,
    "slug": "web-development",
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

</details>

<details>
<summary><code>DELETE</code> <code>/api/v1/admin/services/:id</code> - Delete Service</summary>

**Auth:** Bearer token required

**Response 200**

```json
{
  "success": true,
  "message": "Service deleted",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f4"
  }
}
```

</details>

#### Portfolio / Projects

<details>
<summary><code>GET</code> <code>/api/v1/admin/portfolio</code> - List Portfolio / Projects</summary>

Paginated list (includes inactive items).

**Auth:** Bearer token required

**Query params**

| Param | Description |
|---|---|
| `page` | Page number (default 1) |
| `limit` | Items per page (default 10, max 100) |
| `search` | Case-insensitive search in: title, client, description, technologies |
| `sortBy` | Field to sort by, e.g. createdAt, title, sortOrder |
| `order` | asc | desc (default desc) |
| `isActive` | Filter by isActive |
| `category` | Filter by category |
| `isFeatured` | Filter by isFeatured |
| `from / to` | createdAt date range (YYYY-MM-DD) |

**Response 200**

```json
{
  "success": true,
  "message": "Portfolio project list fetched",
  "data": {
    "items": [
      {
        "id": "65f1c0a0e4b0a1b2c3d4e5f5",
        "title": "E-commerce Platform",
        "client": "Acme Co",
        "category": "Web",
        "description": "A headless storefront",
        "thumbnail": "/uploads/p1.jpg",
        "images": [
          "/uploads/p1-a.jpg"
        ],
        "technologies": [
          "Next.js"
        ],
        "metrics": [
          {
            "label": "Conversion",
            "value": "+32%"
          }
        ],
        "projectUrl": "https://example.com",
        "completedOn": "2025-11-01",
        "isFeatured": true,
        "sortOrder": 1,
        "isActive": true,
        "slug": "e-commerce-platform",
        "createdAt": "2026-01-15T10:30:00.000Z",
        "updatedAt": "2026-01-15T10:30:00.000Z"
      }
    ],
    "pagination": {
      "total": 1,
      "page": 1,
      "limit": 10,
      "pages": 1
    }
  }
}
```

</details>

<details>
<summary><code>POST</code> <code>/api/v1/admin/portfolio</code> - Create Portfolio project</summary>

Required fields are validated (422 with a field list on failure).

**Auth:** Bearer token required

**Request body**

```json
{
  "title": "E-commerce Platform",
  "client": "Acme Co",
  "category": "Web",
  "description": "A headless storefront",
  "thumbnail": "/uploads/p1.jpg",
  "images": [
    "/uploads/p1-a.jpg"
  ],
  "technologies": [
    "Next.js"
  ],
  "metrics": [
    {
      "label": "Conversion",
      "value": "+32%"
    }
  ],
  "projectUrl": "https://example.com",
  "completedOn": "2025-11-01",
  "isFeatured": true,
  "sortOrder": 1,
  "isActive": true
}
```

**Response 201**

```json
{
  "success": true,
  "message": "Portfolio project created",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f5",
    "title": "E-commerce Platform",
    "client": "Acme Co",
    "category": "Web",
    "description": "A headless storefront",
    "thumbnail": "/uploads/p1.jpg",
    "images": [
      "/uploads/p1-a.jpg"
    ],
    "technologies": [
      "Next.js"
    ],
    "metrics": [
      {
        "label": "Conversion",
        "value": "+32%"
      }
    ],
    "projectUrl": "https://example.com",
    "completedOn": "2025-11-01",
    "isFeatured": true,
    "sortOrder": 1,
    "isActive": true,
    "slug": "e-commerce-platform",
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

**Response 422**

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    {
      "field": "title",
      "message": "title is required"
    }
  ]
}
```

</details>

<details>
<summary><code>GET</code> <code>/api/v1/admin/portfolio/:id</code> - Get Portfolio project</summary>

**Auth:** Bearer token required

**Response 200**

```json
{
  "success": true,
  "message": "Portfolio project fetched",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f5",
    "title": "E-commerce Platform",
    "client": "Acme Co",
    "category": "Web",
    "description": "A headless storefront",
    "thumbnail": "/uploads/p1.jpg",
    "images": [
      "/uploads/p1-a.jpg"
    ],
    "technologies": [
      "Next.js"
    ],
    "metrics": [
      {
        "label": "Conversion",
        "value": "+32%"
      }
    ],
    "projectUrl": "https://example.com",
    "completedOn": "2025-11-01",
    "isFeatured": true,
    "sortOrder": 1,
    "isActive": true,
    "slug": "e-commerce-platform",
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

**Response 404**

```json
{
  "success": false,
  "message": "Portfolio project not found"
}
```

</details>

<details>
<summary><code>PUT</code> <code>/api/v1/admin/portfolio/:id</code> - Update Portfolio project</summary>

Partial update: send only the fields you want to change.

**Auth:** Bearer token required

**Request body**

```json
{
  "title": "E-commerce Platform",
  "client": "Acme Co"
}
```

**Response 200**

```json
{
  "success": true,
  "message": "Portfolio project updated",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f5",
    "title": "E-commerce Platform",
    "client": "Acme Co",
    "category": "Web",
    "description": "A headless storefront",
    "thumbnail": "/uploads/p1.jpg",
    "images": [
      "/uploads/p1-a.jpg"
    ],
    "technologies": [
      "Next.js"
    ],
    "metrics": [
      {
        "label": "Conversion",
        "value": "+32%"
      }
    ],
    "projectUrl": "https://example.com",
    "completedOn": "2025-11-01",
    "isFeatured": true,
    "sortOrder": 1,
    "isActive": true,
    "slug": "e-commerce-platform",
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

</details>

<details>
<summary><code>PATCH</code> <code>/api/v1/admin/portfolio/:id/status</code> - Toggle Portfolio project Status</summary>

No body = flip `isActive`. Or send `{ "isActive": true|false }` to set it explicitly.

**Auth:** Bearer token required

**Request body**

```json
{
  "isActive": false
}
```

**Response 200**

```json
{
  "success": true,
  "message": "Portfolio project deactivated",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f5",
    "title": "E-commerce Platform",
    "client": "Acme Co",
    "category": "Web",
    "description": "A headless storefront",
    "thumbnail": "/uploads/p1.jpg",
    "images": [
      "/uploads/p1-a.jpg"
    ],
    "technologies": [
      "Next.js"
    ],
    "metrics": [
      {
        "label": "Conversion",
        "value": "+32%"
      }
    ],
    "projectUrl": "https://example.com",
    "completedOn": "2025-11-01",
    "isFeatured": true,
    "sortOrder": 1,
    "isActive": false,
    "slug": "e-commerce-platform",
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

</details>

<details>
<summary><code>DELETE</code> <code>/api/v1/admin/portfolio/:id</code> - Delete Portfolio project</summary>

**Auth:** Bearer token required

**Response 200**

```json
{
  "success": true,
  "message": "Portfolio project deleted",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f5"
  }
}
```

</details>

#### Testimonials

<details>
<summary><code>GET</code> <code>/api/v1/admin/testimonials</code> - List Testimonials</summary>

Paginated list (includes inactive items).

**Auth:** Bearer token required

**Query params**

| Param | Description |
|---|---|
| `page` | Page number (default 1) |
| `limit` | Items per page (default 10, max 100) |
| `search` | Case-insensitive search in: name, company, message, designation |
| `sortBy` | Field to sort by, e.g. createdAt, title, sortOrder |
| `order` | asc | desc (default desc) |
| `isActive` | Filter by isActive |
| `rating` | Filter by rating |
| `from / to` | createdAt date range (YYYY-MM-DD) |

**Response 200**

```json
{
  "success": true,
  "message": "Testimonial list fetched",
  "data": {
    "items": [
      {
        "id": "65f1c0a0e4b0a1b2c3d4e5f6",
        "name": "Priya Sharma",
        "designation": "CEO",
        "company": "Acme Co",
        "avatar": "/uploads/priya.jpg",
        "rating": 5,
        "message": "Delivered on time.",
        "sortOrder": 1,
        "isActive": true,
        "createdAt": "2026-01-15T10:30:00.000Z",
        "updatedAt": "2026-01-15T10:30:00.000Z"
      }
    ],
    "pagination": {
      "total": 1,
      "page": 1,
      "limit": 10,
      "pages": 1
    }
  }
}
```

</details>

<details>
<summary><code>POST</code> <code>/api/v1/admin/testimonials</code> - Create Testimonial</summary>

Required fields are validated (422 with a field list on failure).

**Auth:** Bearer token required

**Request body**

```json
{
  "name": "Priya Sharma",
  "designation": "CEO",
  "company": "Acme Co",
  "avatar": "/uploads/priya.jpg",
  "rating": 5,
  "message": "Delivered on time.",
  "sortOrder": 1,
  "isActive": true
}
```

**Response 201**

```json
{
  "success": true,
  "message": "Testimonial created",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f6",
    "name": "Priya Sharma",
    "designation": "CEO",
    "company": "Acme Co",
    "avatar": "/uploads/priya.jpg",
    "rating": 5,
    "message": "Delivered on time.",
    "sortOrder": 1,
    "isActive": true,
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

**Response 422**

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    {
      "field": "title",
      "message": "title is required"
    }
  ]
}
```

</details>

<details>
<summary><code>GET</code> <code>/api/v1/admin/testimonials/:id</code> - Get Testimonial</summary>

**Auth:** Bearer token required

**Response 200**

```json
{
  "success": true,
  "message": "Testimonial fetched",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f6",
    "name": "Priya Sharma",
    "designation": "CEO",
    "company": "Acme Co",
    "avatar": "/uploads/priya.jpg",
    "rating": 5,
    "message": "Delivered on time.",
    "sortOrder": 1,
    "isActive": true,
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

**Response 404**

```json
{
  "success": false,
  "message": "Testimonial not found"
}
```

</details>

<details>
<summary><code>PUT</code> <code>/api/v1/admin/testimonials/:id</code> - Update Testimonial</summary>

Partial update: send only the fields you want to change.

**Auth:** Bearer token required

**Request body**

```json
{
  "name": "Priya Sharma",
  "designation": "CEO"
}
```

**Response 200**

```json
{
  "success": true,
  "message": "Testimonial updated",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f6",
    "name": "Priya Sharma",
    "designation": "CEO",
    "company": "Acme Co",
    "avatar": "/uploads/priya.jpg",
    "rating": 5,
    "message": "Delivered on time.",
    "sortOrder": 1,
    "isActive": true,
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

</details>

<details>
<summary><code>PATCH</code> <code>/api/v1/admin/testimonials/:id/status</code> - Toggle Testimonial Status</summary>

No body = flip `isActive`. Or send `{ "isActive": true|false }` to set it explicitly.

**Auth:** Bearer token required

**Request body**

```json
{
  "isActive": false
}
```

**Response 200**

```json
{
  "success": true,
  "message": "Testimonial deactivated",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f6",
    "name": "Priya Sharma",
    "designation": "CEO",
    "company": "Acme Co",
    "avatar": "/uploads/priya.jpg",
    "rating": 5,
    "message": "Delivered on time.",
    "sortOrder": 1,
    "isActive": false,
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

</details>

<details>
<summary><code>DELETE</code> <code>/api/v1/admin/testimonials/:id</code> - Delete Testimonial</summary>

**Auth:** Bearer token required

**Response 200**

```json
{
  "success": true,
  "message": "Testimonial deleted",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f6"
  }
}
```

</details>

#### FAQs

<details>
<summary><code>GET</code> <code>/api/v1/admin/faqs</code> - List FAQs</summary>

Paginated list (includes inactive items).

**Auth:** Bearer token required

**Query params**

| Param | Description |
|---|---|
| `page` | Page number (default 1) |
| `limit` | Items per page (default 10, max 100) |
| `search` | Case-insensitive search in: question, answer, category |
| `sortBy` | Field to sort by, e.g. createdAt, title, sortOrder |
| `order` | asc | desc (default desc) |
| `isActive` | Filter by isActive |
| `category` | Filter by category |
| `from / to` | createdAt date range (YYYY-MM-DD) |

**Response 200**

```json
{
  "success": true,
  "message": "FAQ list fetched",
  "data": {
    "items": [
      {
        "id": "65f1c0a0e4b0a1b2c3d4e5f7",
        "question": "Do you offer maintenance?",
        "answer": "Yes, monthly plans.",
        "category": "General",
        "sortOrder": 1,
        "isActive": true,
        "createdAt": "2026-01-15T10:30:00.000Z",
        "updatedAt": "2026-01-15T10:30:00.000Z"
      }
    ],
    "pagination": {
      "total": 1,
      "page": 1,
      "limit": 10,
      "pages": 1
    }
  }
}
```

</details>

<details>
<summary><code>POST</code> <code>/api/v1/admin/faqs</code> - Create FAQ</summary>

Required fields are validated (422 with a field list on failure).

**Auth:** Bearer token required

**Request body**

```json
{
  "question": "Do you offer maintenance?",
  "answer": "Yes, monthly plans.",
  "category": "General",
  "sortOrder": 1,
  "isActive": true
}
```

**Response 201**

```json
{
  "success": true,
  "message": "FAQ created",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f7",
    "question": "Do you offer maintenance?",
    "answer": "Yes, monthly plans.",
    "category": "General",
    "sortOrder": 1,
    "isActive": true,
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

**Response 422**

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    {
      "field": "title",
      "message": "title is required"
    }
  ]
}
```

</details>

<details>
<summary><code>GET</code> <code>/api/v1/admin/faqs/:id</code> - Get FAQ</summary>

**Auth:** Bearer token required

**Response 200**

```json
{
  "success": true,
  "message": "FAQ fetched",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f7",
    "question": "Do you offer maintenance?",
    "answer": "Yes, monthly plans.",
    "category": "General",
    "sortOrder": 1,
    "isActive": true,
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

**Response 404**

```json
{
  "success": false,
  "message": "FAQ not found"
}
```

</details>

<details>
<summary><code>PUT</code> <code>/api/v1/admin/faqs/:id</code> - Update FAQ</summary>

Partial update: send only the fields you want to change.

**Auth:** Bearer token required

**Request body**

```json
{
  "question": "Do you offer maintenance?",
  "answer": "Yes, monthly plans."
}
```

**Response 200**

```json
{
  "success": true,
  "message": "FAQ updated",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f7",
    "question": "Do you offer maintenance?",
    "answer": "Yes, monthly plans.",
    "category": "General",
    "sortOrder": 1,
    "isActive": true,
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

</details>

<details>
<summary><code>PATCH</code> <code>/api/v1/admin/faqs/:id/status</code> - Toggle FAQ Status</summary>

No body = flip `isActive`. Or send `{ "isActive": true|false }` to set it explicitly.

**Auth:** Bearer token required

**Request body**

```json
{
  "isActive": false
}
```

**Response 200**

```json
{
  "success": true,
  "message": "FAQ deactivated",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f7",
    "question": "Do you offer maintenance?",
    "answer": "Yes, monthly plans.",
    "category": "General",
    "sortOrder": 1,
    "isActive": false,
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

</details>

<details>
<summary><code>DELETE</code> <code>/api/v1/admin/faqs/:id</code> - Delete FAQ</summary>

**Auth:** Bearer token required

**Response 200**

```json
{
  "success": true,
  "message": "FAQ deleted",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f7"
  }
}
```

</details>

#### Jobs / Careers

<details>
<summary><code>GET</code> <code>/api/v1/admin/jobs</code> - List Jobs / Careers</summary>

Paginated list (includes inactive items).

**Auth:** Bearer token required

**Query params**

| Param | Description |
|---|---|
| `page` | Page number (default 1) |
| `limit` | Items per page (default 10, max 100) |
| `search` | Case-insensitive search in: title, department, location, skills |
| `sortBy` | Field to sort by, e.g. createdAt, title, sortOrder |
| `order` | asc | desc (default desc) |
| `isActive` | Filter by isActive |
| `department` | Filter by department |
| `type` | Filter by type |
| `location` | Filter by location |
| `from / to` | createdAt date range (YYYY-MM-DD) |

**Response 200**

```json
{
  "success": true,
  "message": "Job list fetched",
  "data": {
    "items": [
      {
        "id": "65f1c0a0e4b0a1b2c3d4e5f8",
        "title": "Full Stack Developer",
        "department": "Engineering",
        "location": "Bengaluru",
        "type": "Full-time",
        "experience": "2-4 years",
        "salary": "₹8-12 LPA",
        "description": "Build and ship features.",
        "responsibilities": [
          "Write code"
        ],
        "requirements": [
          "Node.js"
        ],
        "skills": [
          "React"
        ],
        "applyEmail": "jobs@suhtech.in",
        "deadline": "2026-03-31",
        "isActive": true,
        "slug": "full-stack-developer",
        "createdAt": "2026-01-15T10:30:00.000Z",
        "updatedAt": "2026-01-15T10:30:00.000Z"
      }
    ],
    "pagination": {
      "total": 1,
      "page": 1,
      "limit": 10,
      "pages": 1
    }
  }
}
```

</details>

<details>
<summary><code>POST</code> <code>/api/v1/admin/jobs</code> - Create Job</summary>

Required fields are validated (422 with a field list on failure).

**Auth:** Bearer token required

**Request body**

```json
{
  "title": "Full Stack Developer",
  "department": "Engineering",
  "location": "Bengaluru",
  "type": "Full-time",
  "experience": "2-4 years",
  "salary": "₹8-12 LPA",
  "description": "Build and ship features.",
  "responsibilities": [
    "Write code"
  ],
  "requirements": [
    "Node.js"
  ],
  "skills": [
    "React"
  ],
  "applyEmail": "jobs@suhtech.in",
  "deadline": "2026-03-31",
  "isActive": true
}
```

**Response 201**

```json
{
  "success": true,
  "message": "Job created",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f8",
    "title": "Full Stack Developer",
    "department": "Engineering",
    "location": "Bengaluru",
    "type": "Full-time",
    "experience": "2-4 years",
    "salary": "₹8-12 LPA",
    "description": "Build and ship features.",
    "responsibilities": [
      "Write code"
    ],
    "requirements": [
      "Node.js"
    ],
    "skills": [
      "React"
    ],
    "applyEmail": "jobs@suhtech.in",
    "deadline": "2026-03-31",
    "isActive": true,
    "slug": "full-stack-developer",
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

**Response 422**

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    {
      "field": "title",
      "message": "title is required"
    }
  ]
}
```

</details>

<details>
<summary><code>GET</code> <code>/api/v1/admin/jobs/:id</code> - Get Job</summary>

**Auth:** Bearer token required

**Response 200**

```json
{
  "success": true,
  "message": "Job fetched",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f8",
    "title": "Full Stack Developer",
    "department": "Engineering",
    "location": "Bengaluru",
    "type": "Full-time",
    "experience": "2-4 years",
    "salary": "₹8-12 LPA",
    "description": "Build and ship features.",
    "responsibilities": [
      "Write code"
    ],
    "requirements": [
      "Node.js"
    ],
    "skills": [
      "React"
    ],
    "applyEmail": "jobs@suhtech.in",
    "deadline": "2026-03-31",
    "isActive": true,
    "slug": "full-stack-developer",
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

**Response 404**

```json
{
  "success": false,
  "message": "Job not found"
}
```

</details>

<details>
<summary><code>PUT</code> <code>/api/v1/admin/jobs/:id</code> - Update Job</summary>

Partial update: send only the fields you want to change.

**Auth:** Bearer token required

**Request body**

```json
{
  "title": "Full Stack Developer",
  "department": "Engineering"
}
```

**Response 200**

```json
{
  "success": true,
  "message": "Job updated",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f8",
    "title": "Full Stack Developer",
    "department": "Engineering",
    "location": "Bengaluru",
    "type": "Full-time",
    "experience": "2-4 years",
    "salary": "₹8-12 LPA",
    "description": "Build and ship features.",
    "responsibilities": [
      "Write code"
    ],
    "requirements": [
      "Node.js"
    ],
    "skills": [
      "React"
    ],
    "applyEmail": "jobs@suhtech.in",
    "deadline": "2026-03-31",
    "isActive": true,
    "slug": "full-stack-developer",
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

</details>

<details>
<summary><code>PATCH</code> <code>/api/v1/admin/jobs/:id/status</code> - Toggle Job Status</summary>

No body = flip `isActive`. Or send `{ "isActive": true|false }` to set it explicitly.

**Auth:** Bearer token required

**Request body**

```json
{
  "isActive": false
}
```

**Response 200**

```json
{
  "success": true,
  "message": "Job deactivated",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f8",
    "title": "Full Stack Developer",
    "department": "Engineering",
    "location": "Bengaluru",
    "type": "Full-time",
    "experience": "2-4 years",
    "salary": "₹8-12 LPA",
    "description": "Build and ship features.",
    "responsibilities": [
      "Write code"
    ],
    "requirements": [
      "Node.js"
    ],
    "skills": [
      "React"
    ],
    "applyEmail": "jobs@suhtech.in",
    "deadline": "2026-03-31",
    "isActive": false,
    "slug": "full-stack-developer",
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

</details>

<details>
<summary><code>DELETE</code> <code>/api/v1/admin/jobs/:id</code> - Delete Job</summary>

**Auth:** Bearer token required

**Response 200**

```json
{
  "success": true,
  "message": "Job deleted",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f8"
  }
}
```

</details>

#### Contact / Enquiries

<details>
<summary><code>GET</code> <code>/api/v1/admin/contacts</code> - List Enquiries</summary>

Form submissions are created only through the public contact endpoint.

**Auth:** Bearer token required

**Query params**

| Param | Description |
|---|---|
| `page` |  |
| `limit` |  |
| `search` | name, email, phone, subject, message |
| `status` | New | Contacted | Qualified | Converted | Lost |
| `isRead` | true | false |
| `source` |  |
| `service` |  |
| `from / to` | Date range |

**Response 200**

```json
{
  "success": true,
  "message": "Enquiry list fetched",
  "data": {
    "items": [
      {
        "id": "65f1c0a0e4b0a1b2c3d4e5f9",
        "name": "Ravi Kumar",
        "email": "ravi@example.com",
        "phone": "+91 98765 43210",
        "subject": "Website quote",
        "service": "Web Development",
        "message": "I need a website for my business.",
        "source": "Website",
        "status": "New",
        "notes": "",
        "isRead": false,
        "createdAt": "2026-01-15T10:30:00.000Z",
        "updatedAt": "2026-01-15T10:30:00.000Z"
      }
    ],
    "pagination": {
      "total": 1,
      "page": 1,
      "limit": 10,
      "pages": 1
    }
  }
}
```

</details>

<details>
<summary><code>GET</code> <code>/api/v1/admin/contacts/:id</code> - Get Enquiry</summary>

**Auth:** Bearer token required

**Response 200**

```json
{
  "success": true,
  "message": "Enquiry fetched",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f9",
    "name": "Ravi Kumar",
    "email": "ravi@example.com",
    "phone": "+91 98765 43210",
    "subject": "Website quote",
    "service": "Web Development",
    "message": "I need a website for my business.",
    "source": "Website",
    "status": "New",
    "notes": "",
    "isRead": false,
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

</details>

<details>
<summary><code>PUT</code> <code>/api/v1/admin/contacts/:id</code> - Update Enquiry (status / notes)</summary>

Only `status`, `notes` and `isRead` can be changed.

**Auth:** Bearer token required

**Request body**

```json
{
  "status": "Qualified",
  "notes": "Call back Monday",
  "isRead": true
}
```

**Response 200**

```json
{
  "success": true,
  "message": "Enquiry updated",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f9",
    "name": "Ravi Kumar",
    "email": "ravi@example.com",
    "phone": "+91 98765 43210",
    "subject": "Website quote",
    "service": "Web Development",
    "message": "I need a website for my business.",
    "source": "Website",
    "status": "Qualified",
    "notes": "",
    "isRead": true,
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

</details>

<details>
<summary><code>PATCH</code> <code>/api/v1/admin/contacts/:id/status</code> - Toggle Enquiry Read</summary>

Flips `isRead` (or send `{ "isRead": true }`).

**Auth:** Bearer token required

**Request body**

```json
{
  "isRead": true
}
```

**Response 200**

```json
{
  "success": true,
  "message": "Enquiry isRead set to true",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f9",
    "name": "Ravi Kumar",
    "email": "ravi@example.com",
    "phone": "+91 98765 43210",
    "subject": "Website quote",
    "service": "Web Development",
    "message": "I need a website for my business.",
    "source": "Website",
    "status": "New",
    "notes": "",
    "isRead": true,
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

</details>

<details>
<summary><code>DELETE</code> <code>/api/v1/admin/contacts/:id</code> - Delete Enquiry</summary>

**Auth:** Bearer token required

**Response 200**

```json
{
  "success": true,
  "message": "Enquiry deleted",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f9"
  }
}
```

</details>

#### Newsletter

<details>
<summary><code>GET</code> <code>/api/v1/admin/newsletter</code> - List Subscribers</summary>

**Auth:** Bearer token required

**Query params**

| Param | Description |
|---|---|
| `page` |  |
| `limit` |  |
| `search` | email |
| `isActive` | true | false |

**Response 200**

```json
{
  "success": true,
  "message": "Subscriber list fetched",
  "data": {
    "items": [
      {
        "id": "65f1c0a0e4b0a1b2c3d4e5f8",
        "email": "sub@example.com",
        "isActive": true,
        "subscribedAt": "2026-01-15T10:30:00.000Z",
        "createdAt": "2026-01-15T10:30:00.000Z",
        "updatedAt": "2026-01-15T10:30:00.000Z"
      }
    ],
    "pagination": {
      "total": 1,
      "page": 1,
      "limit": 10,
      "pages": 1
    }
  }
}
```

</details>

<details>
<summary><code>GET</code> <code>/api/v1/admin/newsletter/:id</code> - Get Subscriber</summary>

**Auth:** Bearer token required

**Response 200**

```json
{
  "success": true,
  "message": "Subscriber fetched",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f8",
    "email": "sub@example.com",
    "isActive": true,
    "subscribedAt": "2026-01-15T10:30:00.000Z",
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

</details>

<details>
<summary><code>PATCH</code> <code>/api/v1/admin/newsletter/:id/status</code> - Toggle Subscriber Status</summary>

**Auth:** Bearer token required

**Request body**

```json
{
  "isActive": false
}
```

**Response 200**

```json
{
  "success": true,
  "message": "Subscriber deactivated",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f8",
    "email": "sub@example.com",
    "isActive": false,
    "subscribedAt": "2026-01-15T10:30:00.000Z",
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

</details>

<details>
<summary><code>DELETE</code> <code>/api/v1/admin/newsletter/:id</code> - Delete Subscriber</summary>

**Auth:** Bearer token required

**Response 200**

```json
{
  "success": true,
  "message": "Subscriber deleted",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f8"
  }
}
```

</details>

#### Site Settings

<details>
<summary><code>GET</code> <code>/api/v1/admin/settings</code> - Get Settings</summary>

Singleton document; created automatically on first read.

**Auth:** Bearer token required

**Response 200**

```json
{
  "success": true,
  "message": "Settings fetched",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f7",
    "siteName": "SUH Tech",
    "tagline": "Web App Development & DevOps",
    "logo": "/uploads/logo.png",
    "logoDark": "",
    "favicon": "/uploads/favicon.ico",
    "footerText": "© 2026 SUH Tech",
    "contact": {
      "email": "reply@suhtech.in",
      "supportEmail": "",
      "phone": "+91-8178939033",
      "whatsapp": "+91-8178939033",
      "address": "Bengaluru, India",
      "mapUrl": "",
      "workingHours": "Mon-Sat 10am-7pm"
    },
    "social": {
      "facebook": "https://facebook.com/suhtech",
      "instagram": "",
      "linkedin": "https://linkedin.com/company/suhtech",
      "twitter": "",
      "youtube": "",
      "github": ""
    },
    "seo": {
      "metaTitle": "SUH Tech",
      "metaDescription": "...",
      "keywords": [
        "web development"
      ],
      "ogImage": "/uploads/og.png",
      "googleAnalyticsId": ""
    },
    "gstNumber": "",
    "maintenanceMode": false,
    "leadEmailAlerts": true,
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

</details>

<details>
<summary><code>PUT</code> <code>/api/v1/admin/settings</code> - Update Settings</summary>

Partial & deep-merged: sending `{"social":{"twitter":"..."}}` leaves the other social links untouched.

**Auth:** Bearer token required

**Request body**

```json
{
  "siteName": "SUH Tech",
  "logo": "/uploads/logo.png",
  "contact": {
    "phone": "+91-8178939033"
  },
  "social": {
    "twitter": "https://twitter.com/suhtech"
  },
  "seo": {
    "metaTitle": "SUH Tech"
  },
  "maintenanceMode": false
}
```

**Response 200**

```json
{
  "success": true,
  "message": "Settings updated",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f7",
    "siteName": "SUH Tech",
    "tagline": "Web App Development & DevOps",
    "logo": "/uploads/logo.png",
    "logoDark": "",
    "favicon": "/uploads/favicon.ico",
    "footerText": "© 2026 SUH Tech",
    "contact": {
      "email": "reply@suhtech.in",
      "supportEmail": "",
      "phone": "+91-8178939033",
      "whatsapp": "+91-8178939033",
      "address": "Bengaluru, India",
      "mapUrl": "",
      "workingHours": "Mon-Sat 10am-7pm"
    },
    "social": {
      "facebook": "https://facebook.com/suhtech",
      "instagram": "",
      "linkedin": "https://linkedin.com/company/suhtech",
      "twitter": "",
      "youtube": "",
      "github": ""
    },
    "seo": {
      "metaTitle": "SUH Tech",
      "metaDescription": "...",
      "keywords": [
        "web development"
      ],
      "ogImage": "/uploads/og.png",
      "googleAnalyticsId": ""
    },
    "gstNumber": "",
    "maintenanceMode": false,
    "leadEmailAlerts": true,
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

</details>

#### Media Uploads

<details>
<summary><code>POST</code> <code>/api/v1/admin/media/upload</code> - Upload File(s)</summary>

`multipart/form-data`. Field `file` = one file (response is an object), field `files` = up to 10 files (response is an array). Optional text fields: `folder`, `alt`. Allowed: JPG, PNG, WEBP, GIF, AVIF, ICO, PDF - max 5 MB each (configurable). **Use `data.url` (or `data.path`) as the value of image fields in other modules.**

**Auth:** Bearer token required

**Body** (`multipart/form-data`)

| Field | Type | Example |
|---|---|---|
| `file` | file | The image |
| `folder` | text | brand |
| `alt` | text | Company logo |

**Response 201**

```json
{
  "success": true,
  "message": "1 file(s) uploaded",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f6",
    "filename": "1768473000000-a1b2c3d4e5f6.png",
    "originalName": "logo.png",
    "title": "",
    "alt": "Company logo",
    "folder": "brand",
    "mimeType": "image/png",
    "size": 20480,
    "path": "/uploads/1768473000000-a1b2c3d4e5f6.png",
    "url": "http://localhost:5000/uploads/1768473000000-a1b2c3d4e5f6.png",
    "isActive": true,
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

**Response 400**

```json
{
  "success": false,
  "message": "Unsupported file type \"text/html\". Allowed: JPG, PNG, WEBP, GIF, AVIF, ICO, PDF"
}
```

</details>

<details>
<summary><code>GET</code> <code>/api/v1/admin/media</code> - List Media</summary>

**Auth:** Bearer token required

**Query params**

| Param | Description |
|---|---|
| `page` |  |
| `limit` |  |
| `search` | originalName, title, alt |
| `folder` |  |
| `mimeType` | e.g. image/png |
| `isActive` |  |

**Response 200**

```json
{
  "success": true,
  "message": "Media file list fetched",
  "data": {
    "items": [
      {
        "id": "65f1c0a0e4b0a1b2c3d4e5f6",
        "filename": "1768473000000-a1b2c3d4e5f6.png",
        "originalName": "logo.png",
        "title": "",
        "alt": "Company logo",
        "folder": "brand",
        "mimeType": "image/png",
        "size": 20480,
        "path": "/uploads/1768473000000-a1b2c3d4e5f6.png",
        "url": "http://localhost:5000/uploads/1768473000000-a1b2c3d4e5f6.png",
        "isActive": true,
        "createdAt": "2026-01-15T10:30:00.000Z",
        "updatedAt": "2026-01-15T10:30:00.000Z"
      }
    ],
    "pagination": {
      "total": 1,
      "page": 1,
      "limit": 10,
      "pages": 1
    }
  }
}
```

</details>

<details>
<summary><code>GET</code> <code>/api/v1/admin/media/:id</code> - Get Media</summary>

**Auth:** Bearer token required

**Response 200**

```json
{
  "success": true,
  "message": "Media file fetched",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f6",
    "filename": "1768473000000-a1b2c3d4e5f6.png",
    "originalName": "logo.png",
    "title": "",
    "alt": "Company logo",
    "folder": "brand",
    "mimeType": "image/png",
    "size": 20480,
    "path": "/uploads/1768473000000-a1b2c3d4e5f6.png",
    "url": "http://localhost:5000/uploads/1768473000000-a1b2c3d4e5f6.png",
    "isActive": true,
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

</details>

<details>
<summary><code>PUT</code> <code>/api/v1/admin/media/:id</code> - Update Media (alt/title/folder)</summary>

**Auth:** Bearer token required

**Request body**

```json
{
  "alt": "Company logo",
  "title": "Logo",
  "folder": "brand"
}
```

**Response 200**

```json
{
  "success": true,
  "message": "Media file updated",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f6",
    "filename": "1768473000000-a1b2c3d4e5f6.png",
    "originalName": "logo.png",
    "title": "",
    "alt": "Company logo",
    "folder": "brand",
    "mimeType": "image/png",
    "size": 20480,
    "path": "/uploads/1768473000000-a1b2c3d4e5f6.png",
    "url": "http://localhost:5000/uploads/1768473000000-a1b2c3d4e5f6.png",
    "isActive": true,
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

</details>

<details>
<summary><code>PATCH</code> <code>/api/v1/admin/media/:id/status</code> - Toggle Media Status</summary>

**Auth:** Bearer token required

**Request body**

```json
{
  "isActive": false
}
```

**Response 200**

```json
{
  "success": true,
  "message": "Media file deactivated",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f6",
    "filename": "1768473000000-a1b2c3d4e5f6.png",
    "originalName": "logo.png",
    "title": "",
    "alt": "Company logo",
    "folder": "brand",
    "mimeType": "image/png",
    "size": 20480,
    "path": "/uploads/1768473000000-a1b2c3d4e5f6.png",
    "url": "http://localhost:5000/uploads/1768473000000-a1b2c3d4e5f6.png",
    "isActive": false,
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

</details>

<details>
<summary><code>DELETE</code> <code>/api/v1/admin/media/:id</code> - Delete Media</summary>

Deletes the record **and** the file on disk.

**Auth:** Bearer token required

**Response 200**

```json
{
  "success": true,
  "message": "Media file deleted",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f6"
  }
}
```

</details>

### 🌐 Public APIs  (`/api/v1/public/...`, no auth, active content only)

#### Hero / Banners

<details>
<summary><code>GET</code> <code>/api/v1/public/heroes</code> - List Hero / Banners (public)</summary>

Only `isActive: true` items.

**Auth:** none

**Query params**

| Param | Description |
|---|---|
| `page` | Page number (default 1) |
| `limit` | Items per page (default 10, max 100) |
| `search` | Case-insensitive search in: title, subtitle, badge |
| `sortBy` | Field to sort by, e.g. createdAt, title, sortOrder |
| `order` | asc | desc (default desc) |
| `placement` | Filter by placement (home, about, services...) |

**Response 200**

```json
{
  "success": true,
  "message": "Hero list fetched",
  "data": {
    "items": [
      {
        "id": "65f1c0a0e4b0a1b2c3d4e5f1",
        "placement": "home",
        "badge": "Next-Gen IT Solutions",
        "title": "We build fast, scalable web products",
        "subtitle": "Websites, apps and DevOps.",
        "image": "/uploads/hero.jpg",
        "primaryCta": {
          "label": "Get a quote",
          "url": "/contact"
        },
        "secondaryCta": {
          "label": "Our work",
          "url": "/portfolio"
        },
        "stats": [
          {
            "value": "150+",
            "label": "Projects"
          }
        ],
        "sortOrder": 1,
        "isActive": true,
        "createdAt": "2026-01-15T10:30:00.000Z",
        "updatedAt": "2026-01-15T10:30:00.000Z"
      }
    ],
    "pagination": {
      "total": 1,
      "page": 1,
      "limit": 10,
      "pages": 1
    }
  }
}
```

</details>

#### Pages / Sections

<details>
<summary><code>GET</code> <code>/api/v1/public/pages</code> - List Pages / Sections (public)</summary>

Only `isActive: true` items.

**Auth:** none

**Query params**

| Param | Description |
|---|---|
| `page` | Page number (default 1) |
| `limit` | Items per page (default 10, max 100) |
| `search` | Case-insensitive search in: title, slug, summary |
| `sortBy` | Field to sort by, e.g. createdAt, title, sortOrder |
| `order` | asc | desc (default desc) |

**Response 200**

```json
{
  "success": true,
  "message": "Page list fetched",
  "data": {
    "items": [
      {
        "id": "65f1c0a0e4b0a1b2c3d4e5f2",
        "title": "About",
        "slug": "about",
        "summary": "Who we are",
        "bannerImage": "/uploads/about.jpg",
        "sections": [
          {
            "key": "mission",
            "eyebrow": "Our mission",
            "title": "Technology that grows businesses",
            "body": "We are a team of...",
            "sortOrder": 1,
            "isActive": true,
            "items": [
              {
                "title": "Quality",
                "description": "We care.",
                "icon": "star"
              }
            ]
          }
        ],
        "content": {},
        "seo": {
          "metaTitle": "About SUH Tech",
          "metaDescription": "Learn about us"
        },
        "isActive": true,
        "createdAt": "2026-01-15T10:30:00.000Z",
        "updatedAt": "2026-01-15T10:30:00.000Z"
      }
    ],
    "pagination": {
      "total": 1,
      "page": 1,
      "limit": 10,
      "pages": 1
    }
  }
}
```

</details>

<details>
<summary><code>GET</code> <code>/api/v1/public/pages/:slug</code> - Get Page by slug</summary>

Accepts the slug (or the id). 404 if missing or inactive.

**Auth:** none

**Response 200**

```json
{
  "success": true,
  "message": "Page fetched",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f2",
    "title": "About",
    "slug": "about",
    "summary": "Who we are",
    "bannerImage": "/uploads/about.jpg",
    "sections": [
      {
        "key": "mission",
        "eyebrow": "Our mission",
        "title": "Technology that grows businesses",
        "body": "We are a team of...",
        "sortOrder": 1,
        "isActive": true,
        "items": [
          {
            "title": "Quality",
            "description": "We care.",
            "icon": "star"
          }
        ]
      }
    ],
    "content": {},
    "seo": {
      "metaTitle": "About SUH Tech",
      "metaDescription": "Learn about us"
    },
    "isActive": true,
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

**Response 404**

```json
{
  "success": false,
  "message": "Page not found"
}
```

</details>

#### Blogs / Articles

<details>
<summary><code>GET</code> <code>/api/v1/public/blogs</code> - List Blogs / Articles (public)</summary>

Only `isActive: true` items.

**Auth:** none

**Query params**

| Param | Description |
|---|---|
| `page` | Page number (default 1) |
| `limit` | Items per page (default 10, max 100) |
| `search` | Case-insensitive search in: title, excerpt, author, tags, category |
| `sortBy` | Field to sort by, e.g. createdAt, title, sortOrder |
| `order` | asc | desc (default desc) |
| `category` | Filter by category |
| `author` | Filter by author |
| `isFeatured` | Filter by isFeatured |
| `tags` | Filter by tags |

**Response 200**

```json
{
  "success": true,
  "message": "Blog list fetched",
  "data": {
    "items": [
      {
        "id": "65f1c0a0e4b0a1b2c3d4e5f3",
        "title": "Why Next.js?",
        "excerpt": "A short intro",
        "content": "<p>Full HTML content</p>",
        "coverImage": "/uploads/cover.jpg",
        "category": "Development",
        "tags": [
          "nextjs",
          "react"
        ],
        "author": "SUH Tech Team",
        "isFeatured": false,
        "seo": {
          "metaTitle": "Why Next.js?"
        },
        "isActive": true,
        "slug": "why-next-js",
        "createdAt": "2026-01-15T10:30:00.000Z",
        "updatedAt": "2026-01-15T10:30:00.000Z"
      }
    ],
    "pagination": {
      "total": 1,
      "page": 1,
      "limit": 10,
      "pages": 1
    }
  }
}
```

</details>

<details>
<summary><code>GET</code> <code>/api/v1/public/blogs/:slug</code> - Get Blog by slug</summary>

Accepts the slug (or the id). 404 if missing or inactive.

**Auth:** none

**Response 200**

```json
{
  "success": true,
  "message": "Blog fetched",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f3",
    "title": "Why Next.js?",
    "excerpt": "A short intro",
    "content": "<p>Full HTML content</p>",
    "coverImage": "/uploads/cover.jpg",
    "category": "Development",
    "tags": [
      "nextjs",
      "react"
    ],
    "author": "SUH Tech Team",
    "isFeatured": false,
    "seo": {
      "metaTitle": "Why Next.js?"
    },
    "isActive": true,
    "slug": "why-next-js",
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

**Response 404**

```json
{
  "success": false,
  "message": "Blog not found"
}
```

</details>

#### Services

<details>
<summary><code>GET</code> <code>/api/v1/public/services</code> - List Services (public)</summary>

Only `isActive: true` items.

**Auth:** none

**Query params**

| Param | Description |
|---|---|
| `page` | Page number (default 1) |
| `limit` | Items per page (default 10, max 100) |
| `search` | Case-insensitive search in: title, shortDescription, slug, technologies |
| `sortBy` | Field to sort by, e.g. createdAt, title, sortOrder |
| `order` | asc | desc (default desc) |

**Response 200**

```json
{
  "success": true,
  "message": "Service list fetched",
  "data": {
    "items": [
      {
        "id": "65f1c0a0e4b0a1b2c3d4e5f4",
        "title": "Web Development",
        "shortDescription": "Fast SEO-ready sites",
        "overview": "Long text...",
        "icon": "code",
        "image": "/uploads/web.jpg",
        "outcomes": [
          "Higher conversions"
        ],
        "process": [
          {
            "title": "Discover",
            "description": "We learn your goals"
          }
        ],
        "technologies": [
          "Next.js",
          "Node.js"
        ],
        "pricing": [
          "Starting at ₹25,000"
        ],
        "faqs": [
          {
            "question": "How long?",
            "answer": "3-6 weeks"
          }
        ],
        "sortOrder": 1,
        "isActive": true,
        "slug": "web-development",
        "createdAt": "2026-01-15T10:30:00.000Z",
        "updatedAt": "2026-01-15T10:30:00.000Z"
      }
    ],
    "pagination": {
      "total": 1,
      "page": 1,
      "limit": 10,
      "pages": 1
    }
  }
}
```

</details>

<details>
<summary><code>GET</code> <code>/api/v1/public/services/:slug</code> - Get Service by slug</summary>

Accepts the slug (or the id). 404 if missing or inactive.

**Auth:** none

**Response 200**

```json
{
  "success": true,
  "message": "Service fetched",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f4",
    "title": "Web Development",
    "shortDescription": "Fast SEO-ready sites",
    "overview": "Long text...",
    "icon": "code",
    "image": "/uploads/web.jpg",
    "outcomes": [
      "Higher conversions"
    ],
    "process": [
      {
        "title": "Discover",
        "description": "We learn your goals"
      }
    ],
    "technologies": [
      "Next.js",
      "Node.js"
    ],
    "pricing": [
      "Starting at ₹25,000"
    ],
    "faqs": [
      {
        "question": "How long?",
        "answer": "3-6 weeks"
      }
    ],
    "sortOrder": 1,
    "isActive": true,
    "slug": "web-development",
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

**Response 404**

```json
{
  "success": false,
  "message": "Service not found"
}
```

</details>

#### Portfolio / Projects

<details>
<summary><code>GET</code> <code>/api/v1/public/portfolio</code> - List Portfolio / Projects (public)</summary>

Only `isActive: true` items.

**Auth:** none

**Query params**

| Param | Description |
|---|---|
| `page` | Page number (default 1) |
| `limit` | Items per page (default 10, max 100) |
| `search` | Case-insensitive search in: title, client, description, technologies |
| `sortBy` | Field to sort by, e.g. createdAt, title, sortOrder |
| `order` | asc | desc (default desc) |
| `category` | Filter by category |
| `isFeatured` | Filter by isFeatured |

**Response 200**

```json
{
  "success": true,
  "message": "Portfolio project list fetched",
  "data": {
    "items": [
      {
        "id": "65f1c0a0e4b0a1b2c3d4e5f5",
        "title": "E-commerce Platform",
        "client": "Acme Co",
        "category": "Web",
        "description": "A headless storefront",
        "thumbnail": "/uploads/p1.jpg",
        "images": [
          "/uploads/p1-a.jpg"
        ],
        "technologies": [
          "Next.js"
        ],
        "metrics": [
          {
            "label": "Conversion",
            "value": "+32%"
          }
        ],
        "projectUrl": "https://example.com",
        "completedOn": "2025-11-01",
        "isFeatured": true,
        "sortOrder": 1,
        "isActive": true,
        "slug": "e-commerce-platform",
        "createdAt": "2026-01-15T10:30:00.000Z",
        "updatedAt": "2026-01-15T10:30:00.000Z"
      }
    ],
    "pagination": {
      "total": 1,
      "page": 1,
      "limit": 10,
      "pages": 1
    }
  }
}
```

</details>

<details>
<summary><code>GET</code> <code>/api/v1/public/portfolio/:slug</code> - Get Portfolio project by slug</summary>

Accepts the slug (or the id). 404 if missing or inactive.

**Auth:** none

**Response 200**

```json
{
  "success": true,
  "message": "Portfolio project fetched",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f5",
    "title": "E-commerce Platform",
    "client": "Acme Co",
    "category": "Web",
    "description": "A headless storefront",
    "thumbnail": "/uploads/p1.jpg",
    "images": [
      "/uploads/p1-a.jpg"
    ],
    "technologies": [
      "Next.js"
    ],
    "metrics": [
      {
        "label": "Conversion",
        "value": "+32%"
      }
    ],
    "projectUrl": "https://example.com",
    "completedOn": "2025-11-01",
    "isFeatured": true,
    "sortOrder": 1,
    "isActive": true,
    "slug": "e-commerce-platform",
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

**Response 404**

```json
{
  "success": false,
  "message": "Portfolio project not found"
}
```

</details>

#### Testimonials

<details>
<summary><code>GET</code> <code>/api/v1/public/testimonials</code> - List Testimonials (public)</summary>

Only `isActive: true` items.

**Auth:** none

**Query params**

| Param | Description |
|---|---|
| `page` | Page number (default 1) |
| `limit` | Items per page (default 10, max 100) |
| `search` | Case-insensitive search in: name, company, message, designation |
| `sortBy` | Field to sort by, e.g. createdAt, title, sortOrder |
| `order` | asc | desc (default desc) |
| `rating` | Filter by rating |

**Response 200**

```json
{
  "success": true,
  "message": "Testimonial list fetched",
  "data": {
    "items": [
      {
        "id": "65f1c0a0e4b0a1b2c3d4e5f6",
        "name": "Priya Sharma",
        "designation": "CEO",
        "company": "Acme Co",
        "avatar": "/uploads/priya.jpg",
        "rating": 5,
        "message": "Delivered on time.",
        "sortOrder": 1,
        "isActive": true,
        "createdAt": "2026-01-15T10:30:00.000Z",
        "updatedAt": "2026-01-15T10:30:00.000Z"
      }
    ],
    "pagination": {
      "total": 1,
      "page": 1,
      "limit": 10,
      "pages": 1
    }
  }
}
```

</details>

#### FAQs

<details>
<summary><code>GET</code> <code>/api/v1/public/faqs</code> - List FAQs (public)</summary>

Only `isActive: true` items.

**Auth:** none

**Query params**

| Param | Description |
|---|---|
| `page` | Page number (default 1) |
| `limit` | Items per page (default 10, max 100) |
| `search` | Case-insensitive search in: question, answer, category |
| `sortBy` | Field to sort by, e.g. createdAt, title, sortOrder |
| `order` | asc | desc (default desc) |
| `category` | Filter by category |

**Response 200**

```json
{
  "success": true,
  "message": "FAQ list fetched",
  "data": {
    "items": [
      {
        "id": "65f1c0a0e4b0a1b2c3d4e5f7",
        "question": "Do you offer maintenance?",
        "answer": "Yes, monthly plans.",
        "category": "General",
        "sortOrder": 1,
        "isActive": true,
        "createdAt": "2026-01-15T10:30:00.000Z",
        "updatedAt": "2026-01-15T10:30:00.000Z"
      }
    ],
    "pagination": {
      "total": 1,
      "page": 1,
      "limit": 10,
      "pages": 1
    }
  }
}
```

</details>

#### Jobs / Careers

<details>
<summary><code>GET</code> <code>/api/v1/public/jobs</code> - List Jobs / Careers (public)</summary>

Only `isActive: true` items.

**Auth:** none

**Query params**

| Param | Description |
|---|---|
| `page` | Page number (default 1) |
| `limit` | Items per page (default 10, max 100) |
| `search` | Case-insensitive search in: title, department, location, skills |
| `sortBy` | Field to sort by, e.g. createdAt, title, sortOrder |
| `order` | asc | desc (default desc) |
| `department` | Filter by department |
| `type` | Filter by type |
| `location` | Filter by location |

**Response 200**

```json
{
  "success": true,
  "message": "Job list fetched",
  "data": {
    "items": [
      {
        "id": "65f1c0a0e4b0a1b2c3d4e5f8",
        "title": "Full Stack Developer",
        "department": "Engineering",
        "location": "Bengaluru",
        "type": "Full-time",
        "experience": "2-4 years",
        "salary": "₹8-12 LPA",
        "description": "Build and ship features.",
        "responsibilities": [
          "Write code"
        ],
        "requirements": [
          "Node.js"
        ],
        "skills": [
          "React"
        ],
        "applyEmail": "jobs@suhtech.in",
        "deadline": "2026-03-31",
        "isActive": true,
        "slug": "full-stack-developer",
        "createdAt": "2026-01-15T10:30:00.000Z",
        "updatedAt": "2026-01-15T10:30:00.000Z"
      }
    ],
    "pagination": {
      "total": 1,
      "page": 1,
      "limit": 10,
      "pages": 1
    }
  }
}
```

</details>

<details>
<summary><code>GET</code> <code>/api/v1/public/jobs/:slug</code> - Get Job by slug</summary>

Accepts the slug (or the id). 404 if missing or inactive.

**Auth:** none

**Response 200**

```json
{
  "success": true,
  "message": "Job fetched",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f8",
    "title": "Full Stack Developer",
    "department": "Engineering",
    "location": "Bengaluru",
    "type": "Full-time",
    "experience": "2-4 years",
    "salary": "₹8-12 LPA",
    "description": "Build and ship features.",
    "responsibilities": [
      "Write code"
    ],
    "requirements": [
      "Node.js"
    ],
    "skills": [
      "React"
    ],
    "applyEmail": "jobs@suhtech.in",
    "deadline": "2026-03-31",
    "isActive": true,
    "slug": "full-stack-developer",
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

**Response 404**

```json
{
  "success": false,
  "message": "Job not found"
}
```

</details>

#### Contact / Enquiries

<details>
<summary><code>POST</code> <code>/api/v1/public/contact</code> - Submit Contact Form</summary>

Rate limited (10 / hour / IP). `website` is a hidden honeypot field: leave it out (or empty) in the real form; bots that fill it are silently ignored.

**Auth:** none

**Request body**

```json
{
  "name": "Ravi Kumar",
  "email": "ravi@example.com",
  "phone": "+91 98765 43210",
  "subject": "Website quote",
  "service": "Web Development",
  "message": "I need a website for my business."
}
```

**Response 201**

```json
{
  "success": true,
  "message": "Thank you! We have received your message and will get back to you shortly.",
  "data": null
}
```

**Response 422**

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    {
      "field": "email",
      "message": "email must be a valid email"
    }
  ]
}
```

</details>

#### Newsletter

<details>
<summary><code>POST</code> <code>/api/v1/public/newsletter/subscribe</code> - Subscribe</summary>

**Auth:** none

**Request body**

```json
{
  "email": "sub@example.com"
}
```

**Response 201**

```json
{
  "success": true,
  "message": "Thanks for subscribing!",
  "data": null
}
```

</details>

<details>
<summary><code>POST</code> <code>/api/v1/public/newsletter/unsubscribe</code> - Unsubscribe</summary>

**Auth:** none

**Request body**

```json
{
  "email": "sub@example.com"
}
```

**Response 200**

```json
{
  "success": true,
  "message": "You have been unsubscribed",
  "data": null
}
```

</details>

#### Site Settings

<details>
<summary><code>GET</code> <code>/api/v1/public/settings</code> - Get Site Settings (public)</summary>

Logo, contact info, social links, SEO defaults. Admin-only flags are removed.

**Auth:** none

**Response 200**

```json
{
  "success": true,
  "message": "Settings fetched",
  "data": {
    "id": "65f1c0a0e4b0a1b2c3d4e5f7",
    "siteName": "SUH Tech",
    "tagline": "Web App Development & DevOps",
    "logo": "/uploads/logo.png",
    "logoDark": "",
    "favicon": "/uploads/favicon.ico",
    "footerText": "© 2026 SUH Tech",
    "contact": {
      "email": "reply@suhtech.in",
      "supportEmail": "",
      "phone": "+91-8178939033",
      "whatsapp": "+91-8178939033",
      "address": "Bengaluru, India",
      "mapUrl": "",
      "workingHours": "Mon-Sat 10am-7pm"
    },
    "social": {
      "facebook": "https://facebook.com/suhtech",
      "instagram": "",
      "linkedin": "https://linkedin.com/company/suhtech",
      "twitter": "",
      "youtube": "",
      "github": ""
    },
    "seo": {
      "metaTitle": "SUH Tech",
      "metaDescription": "...",
      "keywords": [
        "web development"
      ],
      "ogImage": "/uploads/og.png",
      "googleAnalyticsId": ""
    },
    "gstNumber": "",
    "maintenanceMode": false,
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-15T10:30:00.000Z"
  }
}
```

</details>

<!-- API:END -->
# suhtechmainwebsite_backend
