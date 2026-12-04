WITH s AS (
  SELECT dt."Week", SUM(x."Amount") AS amt FROM "Date" dt LEFT JOIN "Sales" x ON x."Date" = dt."Date" GROUP BY ALL
),
w AS (SELECT "Week", amt, LAG(amt) OVER (ORDER BY "Week") AS prev FROM s)
SELECT "Week", amt, prev AS pw, prev AS previous_week FROM w
WHERE amt IS NOT NULL OR prev IS NOT NULL
ORDER BY "Week"
