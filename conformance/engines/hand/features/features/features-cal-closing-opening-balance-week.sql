WITH q AS (
  SELECT dt."Date", SUM(x."Quantity") AS qty
  FROM "Date" dt LEFT JOIN "Sales" x ON x."Date" = dt."Date" GROUP BY ALL
),
w AS (
  SELECT "Week", MAX("Date") AS last_d FROM "Date" GROUP BY "Week"
),
w2 AS (
  SELECT "Week", last_d, LAG(last_d) OVER (ORDER BY "Week") AS prev_last FROM w
),
r AS (
  SELECT w2."Week",
    (SELECT qty FROM q WHERE q."Date" = w2.last_d) AS closing,
    (SELECT qty FROM q WHERE q."Date" = w2.prev_last) AS opening
  FROM w2
)
SELECT * FROM r WHERE closing IS NOT NULL OR opening IS NOT NULL ORDER BY "Week"
