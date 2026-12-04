-- Per Time Calc item (in ordinal order) (applied to each measure reference, not to the measures those reference).
WITH ld AS (SELECT max("Date") AS d FROM "Date"),
ytd AS (SELECT "Date" FROM "Date", ld WHERE "Date" BETWEEN make_date(year(ld.d), 1, 1) AND ld.d),
py AS (SELECT CAST("Date" - INTERVAL 1 YEAR AS DATE) AS "Date" FROM "Date" INTERSECT SELECT "Date" FROM "Date"),
v AS (SELECT
  (SELECT avg(Price) FROM Product) AS ap,
  (SELECT sum(Amount) FROM Sales WHERE OrderDate BETWEEN DATE '1999-01-01' AND DATE '2024-01-18') AS s_db,
  (SELECT sum(Amount) FROM Sales) AS s,
  (SELECT sum(Amount) FROM Sales WHERE OrderDate IN (SELECT "Date" FROM ytd)) AS s_ytd,
  (SELECT sum(Amount) FROM Sales WHERE OrderDate IN (SELECT "Date" FROM py)) AS s_py,
  (SELECT nullif(count(DISTINCT CustomerKey), 0) FROM Sales) AS c,
  (SELECT nullif(count(DISTINCT CustomerKey), 0) FROM Sales WHERE OrderDate IN (SELECT "Date" FROM ytd)) AS c_ytd,
  (SELECT nullif(count(DISTINCT CustomerKey), 0) FROM Sales WHERE OrderDate IN (SELECT "Date" FROM py)) AS c_py),
it(item, chk, share, allsales, cust) AS (
  SELECT 'Current', ap, s / nullif(s, 0), s, c FROM v UNION ALL
  SELECT 'YTD', ap, s_ytd / nullif(s_ytd, 0), s, c_ytd FROM v UNION ALL
  SELECT 'PY', ap, s_py / nullif(s_py, 0), s, c_py FROM v UNION ALL
  SELECT 'YOY', coalesce(ap, 0) - coalesce(ap, 0), coalesce(s / nullif(s, 0), 0) - coalesce(s_py / nullif(s_py, 0), 0), 0, coalesce(c, 0) - coalesce(c_py, 0) FROM v UNION ALL
  SELECT 'Name', NULL, NULL, NULL, NULL FROM v UNION ALL
  SELECT 'Tenfold', s_db * 10, s * 10, s * 10, s * 10 FROM v),
-- Name: SELECTEDMEASURENAME() is text, never blank; text > 1000 holds, so All Sales's name.
r AS (SELECT item, CASE WHEN item = 'Name' THEN 'All Sales'::VARIANT WHEN chk IS NULL THEN 0::VARIANT
   WHEN coalesce(share, 0) > 1000 THEN allsales::DOUBLE::VARIANT
   WHEN (SELECT count(*) FROM Customer) < 0 THEN (SELECT avg(Qty) FROM Sales)::VARIANT
   ELSE cust::DOUBLE::VARIANT END AS m0 FROM it)
SELECT * FROM r WHERE m0 IS NOT NULL
