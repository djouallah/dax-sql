-- ABC class of the bike products among the bike products (ALLSELECTED: Category = Bikes stays), in
-- 2024 and, under the PY item, in 2023 (SAMEPERIODLASTYEAR of 2024's dates).
WITH bp AS (SELECT p.ProductKey, p.Product FROM Product p JOIN Subcategory sc USING (SubcategoryKey)
            JOIN Category c USING (CategoryKey) WHERE c.Category = 'Bikes'),
s AS (SELECT bp.Product, d.Year, sum(sa.Quantity * sa."Net Price") AS amt
      FROM Sales sa JOIN bp USING (ProductKey) JOIN "Date" d ON d."Date" = sa."Order Date"
      WHERE d.Year IN (2023, 2024) GROUP BY ALL),
y(Year) AS (VALUES (2023), (2024)),
pn AS (SELECT DISTINCT Product FROM bp),
g AS (SELECT pn.Product, y.Year, s.amt FROM pn CROSS JOIN y LEFT JOIN s USING (Product, Year)),
pct AS (SELECT a.Product, a.Year,
          CASE WHEN a.amt IS NOT NULL THEN
            (SELECT sum(b.amt) FROM g b WHERE b.Year = a.Year AND coalesce(b.amt, 0) >= a.amt)
            / (SELECT sum(b.amt) FROM g b WHERE b.Year = a.Year) END AS p
        FROM g a),
cls AS (SELECT *, CASE WHEN p IS NULL THEN NULL WHEN p <= 0.7 THEN 'A' WHEN p <= 0.9 THEN 'B' ELSE 'C' END AS c FROM pct),
r AS (SELECT cur.Product, cur.c AS c1, py.c AS c2, py.p AS p2
      FROM cls cur JOIN cls py ON py.Product = cur.Product AND py.Year = 2023 WHERE cur.Year = 2024)
SELECT * FROM r WHERE c1 IS NOT NULL OR c2 IS NOT NULL OR p2 IS NOT NULL ORDER BY Product
