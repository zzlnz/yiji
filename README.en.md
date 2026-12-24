<div align="center">

# YIJI · 衣集

**Full-Stack Vertical Apparel E-Commerce Web Application (Vue 3 + Express + MySQL)**

[简体中文](README.md) | [English](README.en.md)

</div>

---

## Overview

**YIJI (衣集)** is a full-stack e-commerce web application tailored for vertical apparel retail. Designed with the **"Quiet Editorial"** warm-paper design system, it provides both a **responsive customer storefront (mobile & desktop)** and a **role-based administration console**.

### Implemented Features

- **Customer Storefront (`frontend/` · Vant 4 + Editorial Design System)**
  - **Discovery & Filtering**: Editorial home showcase, two-level category tree, multi-dimensional filters (category, brand, price range, stock, sorting), keyword search, editorial topics, and articles.
  - **Product & SKU**: Multi-image gallery, color-swatch & size SKU matrix selector, product Q&A, customer reviews, favorites, browsing history, and Canvas share poster generation.
  - **Checkout & Orders**: Shopping cart, address book, coupons, flash sales (seckill), wallet & loyalty points, order placement, simulated payment, full order state machine (`pending_payment` / `pending_shipment` / `pending_receipt` / `pending_review` / `completed` / `cancelled` / `after_sale`), and after-sales workflow.
  - **Engagement & UX**: Daily check-in, notifications, live customer support chat, 7 theme presets (including dark mode), and responsive layouts for mobile and desktop.
- **Admin Console (`frontend/` · Element Plus 2 + ECharts 5)**
  - **RBAC Permissions**: Four granular roles (`admin`, `operator`, `service`, `readonly`) enforced across both routes and API endpoints.
  - **Operations**: Analytics dashboard (ECharts visualizations & CSV export), product/SKU management, category management, order fulfillment, after-sale review, invoice management, coupon & flash-sale setup, review moderation, banners/topics/articles, media library, customer service workbench, user management, and admin audit logs.
- **Backend API (`backend/` · Express 4 + MySQL 8)**
  - RESTful APIs, dual-portal JWT authentication (access + refresh tokens), `bcryptjs` password hashing, parameterized SQL queries, validated `multer` image uploads (extension allowlist & size limits), visit analytics, and built-in static serving for `frontend/dist`.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | Vue 3.5, Vite 6, Vue Router 4, Pinia, Axios, Vant 4, Element Plus 2, ECharts 5, GSAP |
| **Backend** | Node.js (ESM), Express 4, `mysql2`, `jsonwebtoken`, `bcryptjs`, `multer`, `cors` |
| **Database** | MySQL 8.0+ (33 tables, `utf8mb4`) |
| **Testing & DevOps** | Node API test suite, Puppeteer E2E, GitHub Actions CI, Gitleaks, Dependabot |

---

## Project Structure

```text
yiji/
├── frontend/                   # Vue 3 + Vite 6 app (Storefront + Admin)
│   ├── public/images/fashion/  # Sample apparel product, banner & editorial images
│   ├── src/                    # api, components, router, stores, styles, utils, views
│   ├── .env.example            # Optional frontend env template
│   ├── vite.config.js          # Dev server on port 6100, proxies /api & /uploads to 3030
│   └── package.json
├── backend/                    # Express 4 + MySQL 8 server
│   ├── sql/
│   │   ├── schema.sql          # Clean DDL schema (33 tables)
│   │   ├── seed.example.sql    # Fully sanitized demo seed SQL
│   │   └── migrations/         # Idempotent SQL migrations
│   ├── scripts/seed/           # Apparel & demo data seeding scripts
│   ├── src/                    # config, db, middleware, routes, utils, index.js
│   ├── uploads/.gitkeep        # Local upload target (uploaded files are gitignored)
│   ├── .env.example            # Backend env template
│   └── package.json
├── tests/                      # API acceptance & Puppeteer E2E test suites
├── docs/                       # Documentation hub (SETUP.md, DESIGN.md)
├── .github/                    # GitHub Actions CI, Dependabot & templates
├── start.sh                    # One-command start/stop script (macOS / Linux)
├── SECURITY.md                 # Security policy & hardening checklist
├── CONTRIBUTING.md             # Contribution guide
├── CHANGELOG.md                # Release history
└── LICENSE                     # MIT License
```

---

## Quick Start

For full cross-platform instructions (including Windows 10/11), see [docs/SETUP.md](docs/SETUP.md).

### 1. Prerequisites

- **Node.js** >= 18.11 (20 LTS or 22 LTS recommended)
- **MySQL** >= 8.0 (8.4 LTS recommended)

### 2. Configure Environment Variables

```bash
cp backend/.env.example backend/.env
```

Update `DB_HOST`, `DB_USER`, `DB_PASSWORD`, and `JWT_SECRET` in `backend/.env` to match your local MySQL instance.

### 3. Initialize Database

```bash
# Creates database `micro_mall` with schema + sanitized demo data
mysql --default-character-set=utf8mb4 -u root -p < backend/sql/seed.example.sql
```

### 4. Start Services

- **macOS / Linux (one-command)**:
  ```bash
  chmod +x start.sh
  ./start.sh
  ```
- **Cross-platform / Windows (two terminals)**:
  ```bash
  # Terminal 1: Backend (http://localhost:3030)
  cd backend && npm install && npm run dev

  # Terminal 2: Frontend (http://localhost:6100)
  cd frontend && npm install && npm run dev
  ```

URLs once running:
- Storefront: `http://localhost:6100`
- Admin Console: `http://localhost:6100/admin/login`
- Health Check: `http://localhost:3030/api/health`

---

## Build & Verification

```bash
# Build frontend production bundle (outputs to frontend/dist, gitignored)
cd frontend && npm run build

# Verify backend syntax
cd backend && npm run check

# Run API & E2E tests (requires running local MySQL, backend & frontend)
cd tests && npm install
npm run test:api
npm run test:acceptance
```

---

## Data, Assets & Security Notice

- **No Real Personal Data**: This repository contains zero real user records, phone numbers, addresses, credentials, or production dumps. All records in `backend/sql/seed.example.sql` are synthetic demo fixtures.
- **License & Asset Boundaries**: Original source code is licensed under the **MIT License**. Third-party npm packages remain under their respective licenses. Sample images in `frontend/public/images/fashion/` are provided for demonstration purposes. Copyrighted audio files have been excluded from the repository (if desired locally, place a legally licensed track at `frontend/public/audio/cloud-dance.mp3`).
- **Security**: Payments and logistics are locally simulated. Before deploying publicly, review [SECURITY.md](SECURITY.md) to remove demo accounts, set a strong `JWT_SECRET`, and configure `CORS_ORIGIN`.

## Known Limitations & Roadmap

- Payment and shipping flows are simulated locally without live payment gateway integration.
- Admin charts use `echarts@5.x` (upgrading to v6 is a major breaking change and is tracked via Dependabot).
- Planned improvements: Docker Compose setup and expanded unit test coverage.

## License

Released under the [MIT License](LICENSE).
