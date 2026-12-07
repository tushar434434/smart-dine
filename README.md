# SmartDine — Multi-Tenant QR Restaurant Ordering & Management SaaS

SmartDine is a production-grade, multi-tenant QR-based restaurant ordering and management SaaS platform built with **React + TypeScript + Vite + Tailwind CSS** on the frontend and **Node.js + Express + TypeScript + PostgreSQL + Prisma + Socket.IO + Razorpay** on the backend.

## Architecture Highlights
- **Multi-Tenant Isolation:** Shared PostgreSQL database with mandatory `restaurantId` tenant scoping enforced via a centralized Prisma Client Extension, middleware-resolved membership context, composite unique constraints, and PostgreSQL Row-Level Security (RLS) policies.
- **Color & Design System:** Warm hospitality palette combining **Espresso Brown (`#3E2723`)**, **Warm Cream (`#FAF6F0`)**, and **Baby Blue (`#89CFF0` / `#5BAED6`)** with all 10 motion/micro-interaction principles and `prefers-reduced-motion` support.
- **Order & Payment Integrity:** Independent order & payment state machines, PostgreSQL `DECIMAL(12,2)` monetary storage, immutable order-item snapshots, idempotency keys, and server-side Razorpay signature + raw-body webhook verification.

## Quick Start

```bash
# 1. Start PostgreSQL and Redis
docker compose up -d

# 2. Setup Backend
cd backend
cp .env.example .env
npm install
npx prisma migrate dev --name init
npm run dev

# 3. Setup Frontend
cd ../frontend
cp .env.example .env
npm install
npm run dev
```

## Documentation
- `docs/SRS.md` — Complete Software Requirements Specification
- `docs/DATABASE_DESIGN.md` — ER Diagram, Normalization, Constraints, Indexes, Transactions & RLS
- `docs/API_SPEC.yaml` — OpenAPI 3.0 REST API Specification
