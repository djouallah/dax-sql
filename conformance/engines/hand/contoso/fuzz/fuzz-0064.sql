-- One row: per quarter (with the Date blank row) its share of its sales by category, all categories
-- together (1 where it has sales, blank otherwise), averaged over the nonblank.
WITH qs AS (SELECT DISTINCT Quarter FROM "Date" UNION ALL SELECT NULL),
     qa AS (SELECT d.Quarter, sum(s.Amount) AS amt FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate GROUP BY d.Quarter)
SELECT avg(CASE WHEN qa.amt <> 0 THEN qa.amt / qa.amt END) FROM qs q LEFT JOIN qa ON qa.Quarter = q.Quarter
