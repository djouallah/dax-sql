WITH q AS (SELECT "Date", SUM("Quantity") AS qty FROM "Sales" GROUP BY ALL),
w AS (SELECT "Week", MAX("Date") AS lastd FROM "Date" GROUP BY ALL),
w2 AS (SELECT "Week", lastd, LAG(lastd) OVER (ORDER BY "Week") AS prev_last FROM w),
r AS (
  SELECT d."Date",
    (SELECT qty FROM q WHERE q."Date" = d."Date") AS qty,
    (SELECT qty FROM q WHERE q."Date" = w2.lastd) AS closing,
    (SELECT qty FROM q WHERE q."Date" = w2.prev_last) AS opening
  FROM "Date" d JOIN w2 USING ("Week")
  WHERE d."Week" IN (202413, 202501)
)
SELECT * FROM r WHERE COALESCE(qty, closing, opening) IS NOT NULL ORDER BY "Date"
