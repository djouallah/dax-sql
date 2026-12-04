WITH d AS (SELECT DISTINCT "Day Name", "Day of Week" FROM "Date"),
s AS (SELECT d."Day Name", d."Day of Week", x.amt
      FROM d LEFT JOIN (SELECT dt."Day Name", dt."Day of Week", SUM(s."Amount") AS amt
                        FROM "Sales" s JOIN "Date" dt USING ("Date") GROUP BY ALL) x
      USING ("Day Name", "Day of Week")),
r AS (SELECT "Day of Week", "Day Name", amt,
        SUM(amt) OVER (ORDER BY "Day Name" ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS by_name,
        SUM(amt) OVER (ORDER BY "Day of Week" ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS by_order
      FROM s)
SELECT * FROM r WHERE COALESCE(amt, by_name, by_order) IS NOT NULL ORDER BY "Day of Week"
