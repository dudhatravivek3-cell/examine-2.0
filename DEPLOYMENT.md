# EXAMINE V2 — Production Deployment & Launch Guide

This guide covers everything required to deploy `API` (Node.js/Express/TypeScript/MongoDB) and `UI` (Angular 21) safely to production.

## 1. Environment Variables (`API/.env`)

Copy `API/.env.example` to `API/.env` (never commit `.env`) and configure real values:

- `NODE_ENV=production`
- `PORT=3000`
- `PUBLIC_SITE_URL=https://your-production-domain.com` (used by `GET /api/sitemap.xml`)
- `CORS_ORIGINS=https://your-production-domain.com` (exact origin(s), no wildcards in production)
- `MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/<db>`
- `JWT_SECRET=<random-secret-at-least-32-chars>` (startup fails if missing or `<32` chars)
- `JWT_EXPIRES_IN=1h`
- `BCRYPT_SALT_ROUNDS=12`
- `UPLOAD_STORAGE_DIR=/var/data/examine/uploads` (must point to a **persistent disk/volume** outside public static access)

## 2. Frontend Configuration (`UI`)

- `UI/src/environments/environment.ts` uses `apiBaseUrl: '/api'`.
- Serve the built SPA (`UI/dist/examine-v2/browser`) behind a reverse proxy (Nginx / Caddy / Cloud Load Balancer) that:
  - Serves `index.html` fallback for SPA routes.
  - Proxies `/api/*` to the Node.js API server.
  - Enforces HTTPS.
- Update `UI/public/robots.txt` to uncomment and set your live `Sitemap:` URL.
- Update placeholder contact details in `UI/src/app/core/config/navigation.config.ts` and `UI/src/app/core/config/company-content.config.ts`.

## 3. Initial Super Admin Bootstrap

Run once against the production MongoDB database (no public registration route exists):

```bash
cd API
npm run build
npm run bootstrap:admin:prod
```

Provide the admin name, email, and a strong password when prompted.

## 4. Email Notification Provider Readiness

**Current status:** No SMTP/email provider dependency or credentials are configured yet.

- Product inquiries and Export & Logistics inquiries **save safely to MongoDB** and return unique reference codes.
- The application **does not** falsely report that emails were sent.
- To enable email notifications later, configure a provider (e.g., Nodemailer/SES/SendGrid/Resend) using the optional variables in `API/.env.example`:
  - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`
  - `NOTIFICATION_FROM_EMAIL`, `NOTIFICATION_ADMIN_EMAIL`

## 5. Google Search Console Setup

1. Replace the domain placeholder in `PUBLIC_SITE_URL` (`API/.env`) and `UI/public/robots.txt`.
2. Deploy the site over HTTPS.
3. Open **Google Search Console** → **Add Property** → enter your domain.
4. Verify ownership via DNS TXT record (recommended) or HTML tag in `UI/src/index.html`.
5. Submit your sitemap URL: `https://your-production-domain.com/api/sitemap.xml`.
6. Confirm `/admin/`, `/api/admin/`, and `/api/uploads/` remain disallowed in `robots.txt`.

## 6. Backup & Recovery Recommendations

- **MongoDB:** Enable automated daily snapshots / continuous backups in MongoDB Atlas (or scheduled `mongodump` to encrypted off-site storage).
- **Uploads Directory (`UPLOAD_STORAGE_DIR`):** Back up the persistent volume daily; test restore procedures periodically.
- **Secrets:** Store `MONGODB_URI` and `JWT_SECRET` in your hosting provider's secret manager. Rotate `JWT_SECRET` if compromise is suspected.

## 7. Pre-Launch Checklist

- [ ] `API/.env` configured with production `MONGODB_URI`, `JWT_SECRET`, `CORS_ORIGINS`, `PUBLIC_SITE_URL`, and persistent `UPLOAD_STORAGE_DIR`.
- [ ] Placeholder emails/phones/address replaced in `UI` config files.
- [ ] Initial `super_admin` created via bootstrap script.
- [ ] HTTPS and reverse proxy rules verified (`/api` proxied, SPA fallback active).
- [ ] `GET /api/health` and `GET /api/sitemap.xml` return HTTP `200`.
- [ ] `GET /api/admin/content`, `/api/admin/products`, `/api/uploads/*` return `401` when unauthenticated.
- [ ] Draft/archived products and private documents return `404` publicly.
- [ ] Automated tests pass on both `API` and `UI`.
