-- Per Time Calc item x price (blank row too), the item applied to Sales YTD (not to the measure it
-- references). Name is text (SELECTEDMEASURENAME()), never blank.
WITH pr AS (SELECT DISTINCT Price FROM Product UNION ALL SELECT NULL),
ld AS (SELECT max("Date") AS d FROM "Date"),
py AS (SELECT CAST("Date" - INTERVAL 1 YEAR AS DATE) AS "Date" FROM "Date" INTERSECT SELECT "Date" FROM "Date"),
pyl AS (SELECT max("Date") AS d FROM py),
x AS (SELECT p.Price, s.OrderDate, s.Amount FROM Sales s JOIN Product p USING (ProductKey)),
v AS (SELECT pr.Price,
  (SELECT sum(Amount) FROM x, ld WHERE x.Price IS NOT DISTINCT FROM pr.Price AND x.OrderDate BETWEEN make_date(year(ld.d), 1, 1) AND ld.d) AS cur,
  (SELECT sum(Amount) FROM x, pyl WHERE x.Price IS NOT DISTINCT FROM pr.Price AND x.OrderDate BETWEEN make_date(year(pyl.d), 1, 1) AND pyl.d) AS py,
  (SELECT sum(Amount) FROM x WHERE x.Price IS NOT DISTINCT FROM pr.Price) AS tot
  FROM pr),
r AS (
  SELECT 'Current' AS item, Price, cur::DOUBLE::VARIANT AS m0 FROM v WHERE cur IS NOT NULL UNION ALL
  SELECT 'YTD', Price, cur::DOUBLE::VARIANT FROM v WHERE cur IS NOT NULL UNION ALL
  SELECT 'PY', Price, py::DOUBLE::VARIANT FROM v WHERE py IS NOT NULL UNION ALL
  SELECT 'YOY', Price, (coalesce(cur, 0) - coalesce(py, 0))::DOUBLE::VARIANT FROM v WHERE cur IS NOT NULL OR py IS NOT NULL UNION ALL
  SELECT 'Name', Price, 'Sales YTD'::VARIANT FROM v UNION ALL
  SELECT 'Tenfold', Price, (tot * 10)::DOUBLE::VARIANT FROM v WHERE tot IS NOT NULL)
SELECT * FROM r
