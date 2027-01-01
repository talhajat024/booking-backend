-- 1. add as nullable, because existing rows have no value yet
ALTER TABLE bookings
  ADD COLUMN price NUMERIC(10, 2),
  ADD COLUMN price_unit VARCHAR(20)
    CHECK (price_unit IN ('hour', 'project', 'session', 'visit'));

-- 2. backfill existing bookings from their service
UPDATE bookings bk
SET price = s.price, price_unit = s.price_unit
FROM services s
WHERE s.id = bk.service_id;

-- 3. now require both
ALTER TABLE bookings
  ALTER COLUMN price SET NOT NULL,
  ALTER COLUMN price_unit SET NOT NULL;