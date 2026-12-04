-- grouped by Month, DATEADD by quarters works on months: a month at position p of its quarter goes to the month at p of
-- the quarter of the table k quarters away (none past its end); extending: the last month of a quarter also takes the
-- target's months after p
WITH s AS (SELECT "Date", SUM("Amount") AS amt FROM "Sales" GROUP BY ALL),
qs AS (SELECT "Quarter", ROW_NUMBER() OVER (ORDER BY "Quarter") AS qi FROM (SELECT DISTINCT "Quarter" FROM "Date")),
mm AS (
  SELECT m."Month", qs.qi, ROW_NUMBER() OVER (PARTITION BY m."Quarter" ORDER BY m."Month") AS pos, COUNT(*) OVER (PARTITION BY m."Quarter") AS n
  FROM (SELECT DISTINCT "Month", "Quarter" FROM "Date") m JOIN qs USING ("Quarter")
),
ms AS (SELECT d."Month", SUM(amt) AS amt FROM "Date" d JOIN s USING ("Date") GROUP BY ALL),
sh AS (
  SELECT c."Month", k.k, t."Month" AS tm FROM mm c CROSS JOIN (VALUES (1), (4)) k(k)
  JOIN mm t ON t.qi = c.qi - k.k AND (t.pos = c.pos OR (c.pos = c.n AND t.pos > c.pos))
),
r AS (
  SELECT mm."Month",
    (SELECT amt FROM ms WHERE ms."Month" = mm."Month") AS sales,
    (SELECT SUM(amt) FROM ms JOIN sh ON sh.tm = ms."Month" WHERE sh."Month" = mm."Month" AND sh.k = 1) AS q1,
    (SELECT SUM(amt) FROM ms JOIN sh ON sh.tm = ms."Month" WHERE sh."Month" = mm."Month" AND sh.k = 4) AS q4
  FROM mm
)
SELECT * FROM r WHERE COALESCE(sales, q1, q4) IS NOT NULL ORDER BY "Month"
