WITH tot AS (SELECT sum(Amount) AS s FROM Sales),
best AS (SELECT max(t) AS b FROM (SELECT sum(Amount) AS t FROM Sales GROUP BY CustomerKey)),
ld AS (SELECT max("Date") AS d FROM "Date"),
ytdq AS (SELECT max(Qty) AS q FROM Sales, ld WHERE OrderDate BETWEEN make_date(year(ld.d), 1, 1) AND ld.d),
share AS (SELECT s / nullif(s, 0) AS sh FROM tot),
m0 AS (SELECT CASE WHEN abs(coalesce(sh / nullif(b, 0), 0)) > 1
      THEN (SELECT count(*) FROM Product)::DOUBLE / nullif(round((SELECT max(ReturnQty) FROM Returns), 1), 0)
      ELSE coalesce((SELECT avg(Price) FROM Product), 0) / nullif((SELECT q FROM ytdq), 0) END AS v FROM share, best),
months AS (SELECT DISTINCT Month FROM "Date"),
py AS (SELECT m.Month, (SELECT sum(s.Amount) FROM Sales s WHERE s.OrderDate IN
          (SELECT CAST(d."Date" - INTERVAL 1 YEAR AS DATE) FROM "Date" d WHERE d.Month = m.Month)
          AND s.OrderDate IN (SELECT "Date" FROM "Date")) AS v FROM months m),
m1 AS (SELECT nullif(count(*), 0) AS v FROM py WHERE coalesce(v, 0) > 1),
cats AS (SELECT Category FROM Category UNION ALL SELECT NULL),
m2 AS (SELECT length(left(upper(string_agg(coalesce(Category, ''), '|' ORDER BY coalesce(Category, ''))), 3)) AS v FROM cats)
SELECT m0.v, m1.v, m2.v FROM m0, m1, m2 WHERE coalesce(m0.v, m1.v, m2.v) IS NOT NULL
