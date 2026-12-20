# OpsDesk

OpsDesk is a support ticket dashboard. A signed-in user can create, inspect, edit and delete their own tickets. Charts and summary cards cover all accessible tickets while filters affect only the table.

Live application: https://opsdesk-client.vercel.app  
Backend API: https://opsdesk-u4ec.onrender.com  
Health check: https://opsdesk-u4ec.onrender.com/health

## Local development

Use Node.js 22 or newer with npm workspaces and a running development MongoDB instance. The assessment checks ran on Windows with Node 26.14.0. Run these PowerShell commands from the checkout.

```powershell
Set-Location D:\Achlesh\Project\OpsDesk
npm.cmd install
if (!(Test-Path server/.env)) { Copy-Item server/.env.example server/.env }
if (!(Test-Path client/.env)) { Copy-Item client/.env.example client/.env }
```

Set a private, randomly generated JWT_SECRET of at least 32 characters in server/.env. Check that MONGO_URI points to a dedicated development database before starting. Preserve any existing local settings. Never commit credentials.

```powershell
npm.cmd run dev
```

Open http://localhost:5173 and register. The health route is http://localhost:5000/api/health. Use localhost consistently for cookie handling. If the server rejects startup, check the secret length, origin syntax, port and database connectivity. The startup error intentionally omits connection details.

| Setting | Purpose |
| --- | --- |
| MONGO_URI | Required server connection string. The example selects opsdesk_dev on local MongoDB. |
| JWT_SECRET | Required server-only signing key. Rotation invalidates existing cookies. |
| PORT | API port, default 5000 |
| CLIENT_ORIGINS | Comma-separated exact origins without paths or trailing slashes. Defaults to http://localhost:5173 in development. |
| NODE_ENV | Set production for Secure cookies and mandatory HTTPS origins. |
| VITE_API_URL | Public build-time API base including /api. Defaults to http://localhost:5000/api. |

## Structure

- `client/src/main.tsx` mounts React 18 and the session provider.
- `client/src/context`, `pages` and `services` handle authentication, routes and credentialed Axios calls.
- `client/src/App.tsx` renders the Tailwind dashboard, Recharts analytics, table and modals. `types.ts` defines API and form types.
- `server/src/index.js` loads server/.env. `startup.js` connects Mongoose and opens the listener. `app.js` builds Express independently.
- `server/src/routes`, `middleware`, `controllers` and `models` implement access control, validation, persistence and aggregation.
- `server/test` contains Node tests, in-process collection substitutes and an isolated mongod launcher.

## API

All paths below start at /api. Send JSON. Include credentials in browsers. Writes require an allowed Origin and `X-OpsDesk: 1`. The custom header forces browser preflight on cross-origin writes. Auth responses expose only public user fields. Ticket and statistics results use the data property.

| Method | Path | Result |
| --- | --- | --- |
| GET | /health | 200 service status |
| POST | /auth/register | name, email and password, 201 and session |
| POST | /auth/login | email and password, 200 and session |
| GET | /auth/me | 200 current user |
| POST | /auth/logout | 204 clears cookie |
| GET | /tickets | 200 list and count |
| POST | /tickets | 201 created ticket |
| GET | /tickets/:id | 200 details |
| PUT | /tickets/:id | 200 updated ticket, partial fields supported |
| DELETE | /tickets/:id | 204 empty response |
| GET | /dashboard/stats | 200 totals, statuses and priorities |

Passwords require at least eight characters and at most 72 UTF-8 bytes. Tickets require title (120 characters), description (2000), customerName (100), customerEmail (254) and category. Categories are Technical, Billing, Account and General. Status defaults to Open and also accepts In Progress or Resolved. Priority defaults to Medium and also accepts Low, High or Critical.

Combine search, category, status, priority and sort. For example, `/api/tickets?search=invoice&category=Billing&status=Open&priority=High&sort=oldest`. Search matches literal text across title, description, customer name and email. The default sort is newest. Lists are unpaginated.

Invalid input returns 400, missing authentication 401, rejected origin or CSRF checks 403, missing or inaccessible tickets 404, duplicate accounts 409 and throttled attempts 429. JSON bodies above 32 KB return 413.

## Roles and session limits

Registration always creates a user. Only a trusted database operator should assign the admin role to a verified account. The server reloads the role on each protected request. Admins see and manage all tickets, including records without owners. Never infer legacy ownership from customer names or email. New records use the authenticated creator and API updates cannot transfer ownership.

The HttpOnly JWT expires after eight hours. Logout clears the browser cookie. A copied JWT remains valid until expiry or key rotation. Local cookies use SameSite=Lax. Production uses SameSite=None and Secure. Prefer same-site HTTPS hosting because browsers can block third-party cookies. The failed-attempt limit is shared across login and registration per IP (10 in 15 minutes) and held in process memory. Review trusted proxy settings and use shared throttling before scaling across instances. A reverse proxy can otherwise cause users to share one limit.

## Verification

Local assessment results

- The integration run passed all 11 tests with a temporary MongoDB instance.
- The client production build passed TypeScript checking and Vite bundling. Vite warned that the JavaScript bundle exceeded 500 kB after minification.
- Manual browser verification covered registration, login, logout, session restoration, ticket creation, viewing, editing, deletion, filtering and dashboard counts.

Production deployment and verification

- Frontend deployed successfully on Vercel: https://opsdesk-client.vercel.app
- Backend deployed successfully on Render: https://opsdesk-u4ec.onrender.com
- MongoDB Atlas configured as the production database.
- Production health endpoint verified: https://opsdesk-u4ec.onrender.com/health
- Live browser checks covered registration, login, logout, session restoration after refresh, ticket creation, viewing, editing, deletion, filtering and dashboard statistics.
- A second account was used to verify ticket ownership and access restrictions.

```powershell
npm.cmd test
npm.cmd run build
node --check server/src/index.js
node --check server/src/app.js
node --test server/test/opsdesk.test.js
```

The root test runs the server suite then strict client type checking. The default suite uses Express and Mongoose with mocked collection methods. It checks startup with a stubbed database, authentication, access control, validation, filtering, ordering and analytics. It cannot verify MongoDB aggregation execution or browser behavior.

For full integration install mongod on PATH or set MONGOD_BINARY to its executable. The launcher also recognizes the standard Windows MongoDB 9.0 path. Allow loopback connections and run

```powershell
npm.cmd run test:integration --workspace server
```

This starts a separate mongod with a fresh temporary directory and random loopback port. It runs HTTP requests with Node fetch and cleans up the temporary database. Neither suite imports the dotenv entry point or uses a configured MONGO_URI. No existing MongoDB service is needed for tests.

## Hosting

The production frontend is hosted on Vercel, the backend on Render and the database on MongoDB Atlas.

- Frontend: https://opsdesk-client.vercel.app
- Backend: https://opsdesk-u4ec.onrender.com
- Database: MongoDB Atlas, `opsdesk` database on `CakeUpCluster`.

The Vercel project uses `client` as its root directory and publishes `dist`. The production `VITE_API_URL` is set to `https://opsdesk-u4ec.onrender.com/api`. Render runs the API from the repository root using `npm install` and `npm start`. Its production environment variables are `NODE_ENV`, `JWT_SECRET`, `MONGO_URI` and `CLIENT_ORIGINS`. `CLIENT_ORIGINS` is set to the exact Vercel frontend origin.

For a new deployment, build the client with the production VITE_API_URL set before running `npm.cmd run build`. Publish client/dist. For Vercel use client as the project root so vercel.json handles direct navigation to SPA routes. Run the API from the repository root with `npm.cmd start` after installing dependencies and setting the production variables above. Provide HTTPS, restrict MongoDB access and check /health, registration, reload and logout in a browser. Keep all secrets out of Vite variables.

## Assessment activity

Work on `code0/opsdesk-assessment` started from the manual baseline `900eac4`. The changes replaced bearer storage with cookie sessions, scoped tickets and statistics by role and ownership, connected filters, converted the React application to TypeScript and added automated checks.

The React 18 runtime currently uses React 19 type declarations, so type checking may accept APIs unavailable at runtime. The integration suite uses Node fetch because Supertest was unavailable. Browser checks were manual.

The deployed application focuses on authenticated ticket management and role-based access control. It does not currently include a dedicated administrator dashboard or live-login monitoring interface.