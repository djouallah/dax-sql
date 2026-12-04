WITH q AS (SELECT "Date", SUM("Quantity") AS qty FROM "Sales" GROUP BY ALL),
m AS (SELECT "Month", MAX("Date") AS lastd FROM "Date" GROUP BY ALL),
m2 AS (SELECT "Month", lastd, LAG(lastd) OVER (ORDER BY "Month") AS prev_last FROM m),
r AS (
  SELECT d."Date",
    (SELECT qty FROM q WHERE q."Date" = d."Date") AS qty,
    (SELECT qty FROM q WHERE q."Date" = m2.lastd) AS closing,
    (SELECT qty FROM q WHERE q."Date" = m2.prev_last) AS opening
  FROM "Date" d JOIN m2 USING ("Month")
  WHERE d."Date" BETWEEN DATE '2024-12-30' AND DATE '2025-01-05'
)
SELECT * FROM r WHERE COALESCE(qty, closing, opening) IS NOT NULL ORDER BY "Date"
