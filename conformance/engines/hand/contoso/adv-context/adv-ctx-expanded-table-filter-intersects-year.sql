-- Products of the returns kept: inside, the Returns filter (all its rows) and the Year filter are
-- separate arguments, and Year does not reach Product, so every returned product; outside, the
-- Returns table is evaluated under the year: that year's returns. ALL(Returns): every product.
WITH r AS (SELECT r.ProductKey, r.ReturnQty, d."Year" FROM Returns r JOIN "Date" d ON d."Date" = r."Date")
SELECT
  (SELECT NULLIF(COUNT(*), 0) FROM Product WHERE ProductKey IN (SELECT ProductKey FROM r)),
  (SELECT NULLIF(COUNT(*), 0) FROM Product WHERE ProductKey IN (SELECT ProductKey FROM r WHERE "Year" = 2024)),
  (SELECT NULLIF(COUNT(*), 0) FROM Product),
  (SELECT NULLIF(COUNT(*), 0) FROM Product WHERE ProductKey IN (SELECT ProductKey FROM r WHERE "Year" = 2023 AND ReturnQty >= 1))
