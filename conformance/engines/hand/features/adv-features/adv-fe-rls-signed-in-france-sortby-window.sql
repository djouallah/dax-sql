-- Signed In France (French stores): by month name, a running total over the month numbers
WITH st AS (SELECT StoreKey FROM Store WHERE lower(Country) = 'france'),
g AS (SELECT d."Month Name", d."Month Number", SUM(x.Amount) AS sales
      FROM "Date" d LEFT JOIN (SELECT "Date", Amount FROM Sales JOIN st USING (StoreKey)) x USING ("Date") GROUP BY ALL),
r AS (SELECT *, SUM(sales) OVER (ORDER BY "Month Number") AS running FROM g)
SELECT * FROM r WHERE COALESCE(sales, running) IS NOT NULL ORDER BY "Month Number"
