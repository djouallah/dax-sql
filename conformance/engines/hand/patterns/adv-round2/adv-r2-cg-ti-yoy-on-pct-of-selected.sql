-- By selected category: its share of the selection's sales in 2024; under PY, its share of the
-- selection's sales in 2023 (the item's dates stay under ALLSELECTED()). YoY: share - PY share when
-- both are there.
WITH s AS (SELECT c.Category, d.Year, sum(sa.Quantity * sa."Net Price") AS amt
           FROM Sales sa JOIN Product p USING (ProductKey) JOIN Subcategory sc USING (SubcategoryKey) JOIN Category c USING (CategoryKey)
           JOIN "Date" d ON d."Date" = sa."Order Date"
           WHERE c.Category IN ('Bikes', 'Clothing', 'Accessories') AND d.Year IN (2023, 2024) GROUP BY ALL),
tot AS (SELECT Year, sum(amt) AS t FROM s GROUP BY ALL),
v AS (SELECT c.Category, cur.amt / (SELECT t FROM tot WHERE Year = 2024) AS p, py.amt / (SELECT t FROM tot WHERE Year = 2023) AS pp
      FROM (SELECT DISTINCT Category FROM s) c LEFT JOIN s cur ON cur.Category = c.Category AND cur.Year = 2024
      LEFT JOIN s py ON py.Category = c.Category AND py.Year = 2023)
SELECT Category, p, pp, p - pp FROM v WHERE p IS NOT NULL OR pp IS NOT NULL ORDER BY Category
