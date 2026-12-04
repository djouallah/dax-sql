-- By quarter of 2024: the quarter's customers whose first order is before the quarter's first day;
-- under PY the same quarter of 2023, returning and new (first order on or after its first day).
WITH q AS (SELECT Year, Quarter, min("Date") AS lo, max("Date") AS hi FROM "Date" WHERE Year IN (2023, 2024) GROUP BY ALL),
f AS (SELECT CustomerKey, min("Order Date") AS first FROM Sales GROUP BY ALL),
c AS (SELECT q.Year, q.Quarter,
        NULLIF(count(DISTINCT sa.CustomerKey) FILTER (WHERE f.first < q.lo), 0) AS ret,
        NULLIF(count(DISTINCT sa.CustomerKey) FILTER (WHERE f.first >= q.lo), 0) AS new
      FROM q JOIN Sales sa ON sa."Order Date" BETWEEN q.lo AND q.hi JOIN f USING (CustomerKey) GROUP BY ALL),
r AS (SELECT q.Year, q.Quarter, cur.ret, py.ret AS pret, py.new AS pnew
      FROM q LEFT JOIN c cur USING (Year, Quarter) LEFT JOIN c py ON py.Year = q.Year - 1 AND py.Quarter = q.Quarter
      WHERE q.Year = 2024)
SELECT * FROM r WHERE ret IS NOT NULL OR pret IS NOT NULL OR pnew IS NOT NULL ORDER BY Year, Quarter
