-- Role Bikes: stock of bike products. Per month of 2024: stock on the day before the quarter's
-- start, at the month end, at the end of the fiscal year (6/30) within the Date table, and on the
-- month's last date with a snapshot.
WITH inv AS (SELECT i."Date", i."On Hand" FROM Inventory i JOIN Product p USING (ProductKey)
             JOIN Subcategory sc USING (SubcategoryKey) JOIN Category cat USING (CategoryKey) WHERE cat.Category = 'Bikes'),
m AS (SELECT YearMonth, min("Date") AS lo, max("Date") AS hi, min(Year) AS y, min(Quarter) AS q, min(Month) AS mo
      FROM "Date" WHERE Year = 2024 GROUP BY YearMonth),
r AS (SELECT m.YearMonth,
  (SELECT sum("On Hand") FROM inv WHERE "Date" = (SELECT max("Date") FROM "Date" WHERE "Date" < make_date(m.y, 3 * m.q - 2, 1))) AS oq,
  (SELECT sum("On Hand") FROM inv WHERE "Date" = m.hi) AS cm,
  (SELECT sum("On Hand") FROM inv WHERE "Date" = (SELECT max("Date") FROM "Date"
      WHERE "Date" <= make_date(CASE WHEN m.mo <= 6 THEN m.y ELSE m.y + 1 END, 6, 30))) AS cfy,
  (SELECT sum("On Hand") FROM inv WHERE "Date" = (SELECT max("Date") FROM inv WHERE "Date" BETWEEN m.lo AND m.hi)) AS st
  FROM m)
SELECT * FROM r WHERE oq IS NOT NULL OR cm IS NOT NULL OR cfy IS NOT NULL OR st IS NOT NULL ORDER BY YearMonth
