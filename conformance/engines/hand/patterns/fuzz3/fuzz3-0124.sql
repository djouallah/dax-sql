-- The city (Customer's blank row too; rows with sales) of smallest sales in the fiscal year before the
-- Date table's last fiscal year (every fiscal month).
WITH fy AS (SELECT max("Fiscal Year") AS fy FROM "Date"),
     c AS (SELECT k.City, sum(s.Quantity * s."Net Price") AS v
           FROM Sales s JOIN Customer k USING (CustomerKey) JOIN "Date" d ON d."Date" = s."Order Date", fy
           WHERE d."Fiscal Year" = fy.fy - 1 AND d."Fiscal Month" IN (SELECT "Fiscal Month" FROM "Date") GROUP BY 1)
SELECT * FROM c WHERE v = (SELECT min(v) FROM c)
