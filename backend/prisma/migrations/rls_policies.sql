-- SmartDine Defense-in-Depth PostgreSQL Row-Level Security (RLS)
-- Applied after Prisma migrations on tenant-owned tables.
-- Application transactions set: SET LOCAL app.current_restaurant_id = '<uuid>';

DO $$
DECLARE
  tbl TEXT;
  tenant_tables TEXT[] := ARRAY[
    'RestaurantTable',
    'TableSession',
    'Category',
    'MenuItem',
    'Order',
    'Payment',
    'Review',
    'Notification'
  ];
BEGIN
  FOREACH tbl IN ARRAY tenant_tables LOOP
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = tbl) THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
      EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_policy ON public.%I;', tbl);
      EXECUTE format(
        'CREATE POLICY tenant_isolation_policy ON public.%I
         USING (
           current_setting(''app.current_restaurant_id'', true) IS NULL
           OR "restaurantId"::text = current_setting(''app.current_restaurant_id'', true)
         );',
        tbl
      );
    END IF;
  END LOOP;
END $$;
