-- Per (Day Name, Quarter) of Date, its blank row too. Category is never in scope; HASONEVALUE(Year)
-- holds on the blank row only, where Sales PY SPLY is blank: m0 = MAX(BLANK, ROUND(COUNTROWS(Inventory), 1)),
-- blank where no inventory (Inventory is filtered by Date only). m1: the months in the cell, twice.
WITH k AS (SELECT DISTINCT "Day Name" AS dn, Quarter FROM "Date"),
inv AS (SELECT d."Day Name" AS dn, d.Quarter, count(*) AS n FROM Inventory i JOIN "Date" d ON d.Date = i.Date GROUP BY 1, 2)
SELECT k.dn, k.Quarter, round(inv.n, 1)::BIGINT,
  2 * (SELECT count(DISTINCT Month) FROM "Date" d WHERE d."Day Name" = k.dn AND d.Quarter = k.Quarter)
FROM k LEFT JOIN inv ON inv.dn = k.dn AND inv.Quarter = k.Quarter
UNION ALL SELECT NULL, NULL, NULL, 2
