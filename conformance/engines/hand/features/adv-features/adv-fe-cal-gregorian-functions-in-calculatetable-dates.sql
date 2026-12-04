-- filtered on Month: PREVIOUSMONTH / NEXTQUARTER the month / quarter of the table before / after; SAMEPERIODLASTYEAR at month
-- granularity: the quarter at the same position in the previous year, the month at the same position in that quarter
WITH ms AS (SELECT "Month", LAG("Month") OVER (ORDER BY "Month") AS prev FROM (SELECT DISTINCT "Month" FROM "Date")),
qs AS (SELECT "Quarter", LEAD("Quarter") OVER (ORDER BY "Quarter") AS nxt FROM (SELECT DISTINCT "Quarter" FROM "Date")),
ys AS (SELECT "Year", ROW_NUMBER() OVER (ORDER BY "Year") AS yi FROM (SELECT DISTINCT "Year" FROM "Date")),
mm AS (
  SELECT m.*, ys.yi,
    DENSE_RANK() OVER (PARTITION BY m."Year" ORDER BY m."Quarter") AS qpos,
    ROW_NUMBER() OVER (PARTITION BY m."Quarter" ORDER BY m."Month") AS mpos
  FROM (SELECT DISTINCT "Year", "Quarter", "Month" FROM "Date") m JOIN ys USING ("Year")
),
sply AS (
  SELECT d."Date" FROM mm c JOIN mm t ON t.yi = c.yi - 1 AND t.qpos = c.qpos AND t.mpos = c.mpos
  JOIN "Date" d ON d."Month" = t."Month" WHERE c."Month" = 202503
)
SELECT
  (SELECT string_agg(strftime("Date", '%m-%d'), ',' ORDER BY "Date") FROM "Date" WHERE "Month" IN (SELECT prev FROM ms WHERE "Month" = 202503)) AS prev_month,
  (SELECT COUNT(*) FROM "Date" WHERE "Quarter" IN (SELECT qs.nxt FROM qs WHERE "Quarter" IN (SELECT "Quarter" FROM "Date" WHERE "Month" = 202503))) AS next_quarter,
  (SELECT NULLIF(COUNT(*), 0) FROM sply) AS sply,
  (SELECT MIN("Date") FROM sply) AS sply_first
