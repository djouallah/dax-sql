-- per-row rounding: ROUND half away from zero on the value's decimal digits, CURRENCY to 4 places,
-- ROUNDUP away from zero
SELECT
  sum(round(CAST(Quantity * "Unit Price" * (1 - Discount) AS DECIMAL(38, 10)), 2)),
  sum(Quantity * "Unit Price" * (1 - Discount)),
  sum(CAST(Quantity * "Unit Price" * (1 - Discount) AS DECIMAL(18, 4))),
  sum(sign("Unit Price" * Discount) * ceil(abs("Unit Price" * Discount) * 10) / 10)
FROM Sales
