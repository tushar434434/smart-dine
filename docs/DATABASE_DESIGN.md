# SmartDine Database Architecture & Design

## 1. Entity-Relationship Diagram (Mermaid)

```mermaid
erDiagram
    User ||--o{ Membership : has
    User ||--o{ RefreshToken : owns
    Restaurant ||--o{ Membership : has
    Plan ||--o{ Subscription : defines
    Restaurant ||--o{ Subscription : subscribes
    Restaurant ||--o{ RestaurantTable : owns
    RestaurantTable ||--o{ TableSession : hosts
    Restaurant ||--o{ Category : organizes
    Category ||--o{ MenuItem : contains
    MenuItem ||--o{ MenuItemImage : has
    MenuItem ||--o| MenuItemAvailability : tracks
    Restaurant ||--o{ Order : receives
    TableSession ||--o{ Order : generates
    Order ||--|{ OrderItem : snapshots
    Order ||--o{ OrderStatusHistory : logs
    Order ||--o{ Payment : collects
    Payment ||--o{ PaymentEvent : records
    Payment ||--o{ Refund : refunds
    Order ||--o| Review : receives
    Review ||--o{ ReviewReply : has
    Restaurant ||--o{ AuditLog : audits
    Restaurant ||--o{ IdempotencyKey : guards
    Restaurant ||--o{ Notification : emits
```

## 2. Normalization & Snapshot Decisions
- **3NF for Operational Data:** `Category`, `MenuItem`, `MenuItemAvailability`, and `RestaurantTable` are normalized to prevent update anomalies.
- **Intentional Denormalization for Financial Immutability:** `OrderItem` stores `dishNameSnapshot`, `unitPrice`, `taxRate`, `taxAmount`, `discountAmount`, and `lineTotal`. Editing or archiving a `MenuItem` never mutates historical bills or tax reports.
- **Monetary Precision:** Every monetary column uses `@db.Decimal(12, 2)`. All timestamps are stored in UTC (`TIMESTAMPTZ`).

## 3. Tenant Isolation & Composite Constraints
- **Composite Foreign Keys / Uniques:** Tenant-owned entities enforce `@@unique([restaurantId, ...])` (e.g., `[restaurantId, tableNumber]`, `[restaurantId, slug]`, `[restaurantId, orderNumber]`) so uniqueness is scoped per restaurant.
- **Row-Level Security (RLS):** `backend/prisma/migrations/rls_policies.sql` enables PostgreSQL RLS using `current_setting('app.current_restaurant_id', true)` as defense-in-depth beneath the Prisma tenant client extension.

## 4. Critical ACID Transactions
1. **Order Placement:** Verify active `TableSession` -> lock & read `MenuItem` + `MenuItemAvailability` -> calculate subtotal/tax/total -> insert `Order`, `OrderItem[]`, initial `OrderStatusHistory`, and `IdempotencyKey` atomically.
2. **Webhook Payment Capture:** Insert `PaymentEvent` (unique on `gatewayEventId`) -> update `Payment` to `PAID` -> update `Order.paymentStatus = PAID` and `Order.status = PAID` (or `PREPARING` if auto-kitchen enabled) -> append `OrderStatusHistory`.
3. **Paid Order Rejection & Refund:** Transition `Order` to `REJECTED` + `REFUND_PENDING` -> create `Refund` record -> invoke Razorpay refund API with idempotency -> finalize on webhook.
