# Software Requirements Specification (SRS) — SmartDine SaaS

**Version:** 1.0.0  
**Architecture:** Multi-Tenant Shared-Schema SaaS (PostgreSQL + Prisma + Express + React)  
**Design Palette:** Espresso Brown (`#3E2723`), Warm Cream (`#FAF6F0`), Baby Blue (`#89CFF0` / `#5BAED6`)

---

## 1. Introduction
### 1.1 Purpose
SmartDine eliminates manual order-taking bottlenecks in dine-in restaurants by providing table-specific QR ordering, real-time kitchen orchestration, integrated Razorpay payments, and verified customer feedback across multiple independent restaurant tenants.

### 1.2 Scope
The platform delivers three distinct web applications backed by a single versioned REST + Socket.IO backend:
1. **Customer Web App (Passwordless):** QR resolution, digital menu, cart, checkout, Razorpay payment, live order tracking, and post-completion reviews.
2. **Restaurant Dashboard:** Multi-role workspace for Owners/Admins and Kitchen/Floor Staff covering orders, tables & QR rotation, menu availability, payments/refunds, reviews, staff, and analytics.
3. **Platform Super Admin Console:** Tenant onboarding, suspension/activation, subscription plans, and platform-wide telemetry.

---

## 2. User Roles & RBAC Matrix

| Capability | Platform Super Admin | Restaurant Owner/Admin | Restaurant Staff | Customer (Session) |
| :--- | :---: | :---: | :---: | :---: |
| Manage Tenants & Plans | Yes | No | No | No |
| Restaurant Profile & Staff | View Only | Full | No | No |
| Tables & QR Rotation | No | Full | View Only | Resolve Public QR |
| Menu & Availability | No | Full | Toggle Availability | View Public Menu |
| Approve / Reject Orders | No | Full | No | Place Order |
| Kitchen Status (Prep/Ready/Served) | No | Full | Full | Track Own Order |
| Payments & Refunds | View Only | Full + Refunds | No | Pay Own Order |
| Reviews & Replies | Moderate | View + Reply + Moderate | View Only | Submit (1/order) |

---

## 3. Functional Requirements
- **FR-01 Tenant Isolation:** Every tenant-owned record carries `restaurantId`. Tenant context is derived exclusively from authenticated `Membership` records or cryptographically validated QR tokens—never from client-supplied body/query parameters.
- **FR-02 QR Lifecycle:** Tables generate 256-bit cryptographically random tokens (`https://smartdine.com/r/:slug/t/:token`). Admins may rotate/revoke tokens immediately, invalidating compromised printed QRs without deleting table history.
- **FR-03 Authoritative Checkout:** Order creation validates table/session status, item availability, and recalculates prices, taxes, and totals from PostgreSQL inside an ACID transaction. Item snapshots (`dishName`, `unitPrice`, `taxAmount`, `discountAmount`, `lineTotal`) are immutable.
- **FR-04 Dual State Machines:** Order status (`CREATED -> PENDING_APPROVAL -> ACCEPTED -> PREPARING -> READY -> SERVED -> COMPLETED`, plus `REJECTED`, `CANCELLED`) and Payment status (`UNPAID -> PAYMENT_PENDING -> PAID -> REFUND_PENDING -> REFUNDED`, plus `PAYMENT_FAILED`) are tracked independently.
- **FR-05 Payment Verification:** Razorpay checkout signatures (`HMAC-SHA256`) and raw-body webhooks are verified server-side and processed idempotently via `PaymentEvent.gatewayEventId`.
- **FR-06 Real-Time Sync:** Socket.IO authenticates connections and scopes rooms to `restaurant:{restaurantId}` and `order:{trackingToken}`. REST remains the canonical source of truth.
- **FR-07 Verified Reviews:** Only `COMPLETED` orders are eligible for a single 1–5 star review (`UNIQUE(orderId)`).

---

## 4. Non-Functional Requirements
- **Security:** Argon2/bcrypt password hashing, short-lived JWT access tokens (15m) + rotating HTTP-only refresh tokens with reuse detection, Zod schema validation, Helmet headers, rate limiting, zero stack-trace leakage.
- **Financial Precision:** All currency fields use PostgreSQL `NUMERIC(12,2)` (Prisma `Decimal`); floating-point arithmetic is prohibited.
- **Concurrency & Idempotency:** `Idempotency-Key` header required for order creation, payment initiation, and refunds; optimistic/pessimistic locking on state transitions.
- **Accessibility & Motion:** WCAG 2.1 AA contrast on Brown/Cream/Baby Blue tokens, keyboard navigation, and strict `prefers-reduced-motion` compliance across all 10 animation principles.
