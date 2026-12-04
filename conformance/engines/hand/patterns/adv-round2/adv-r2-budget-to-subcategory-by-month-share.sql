-- Category and Subcategory group apart (two tables: every pair). REMOVEFILTERS(Subcategory) clears
-- its expanded table, Category with it: the share is of all sales, times all categories' budget.
-- By pair in 2024: the sum over the months of the pair's sales share times the month's total
-- budget; the category's budget (Budget relates to Category, not Subcategory).
-- Budget is a decimal: each month's share times it is one too (4 places).
WITH s AS (SELECT sc.CategoryKey, sc.SubcategoryKey, d.YearMonth, sum(sa.Quantity * sa."Net Price") AS amt
           FROM Sales sa JOIN Product p USING (ProductKey) JOIN Subcategory sc USING (SubcategoryKey)
           JOIN "Date" d ON d."Date" = sa."Order Date" WHERE d.Year = 2024 GROUP BY ALL),
ts AS (SELECT YearMonth, sum(amt) AS amt FROM s GROUP BY ALL),
b AS (SELECT CategoryKey, YearMonth, sum(Budget) AS bud FROM Budget
      WHERE YearMonth IN (SELECT YearMonth FROM "Date" WHERE Year = 2024) GROUP BY ALL),
tb AS (SELECT YearMonth, sum(bud) AS bud FROM b GROUP BY ALL),
cats AS (SELECT CategoryKey, Category FROM Category UNION ALL SELECT NULL, NULL),
subs AS (SELECT SubcategoryKey, Subcategory, CategoryKey FROM Subcategory UNION ALL SELECT NULL, NULL, NULL),
share AS (SELECT s.CategoryKey, s.SubcategoryKey, sum(round(s.amt / NULLIF(ts.amt, 0) * tb.bud, 4)::DECIMAL(18, 4)) AS v
          FROM s JOIN ts USING (YearMonth) JOIN tb USING (YearMonth) GROUP BY ALL),
raw AS (SELECT CategoryKey, sum(bud) AS bud FROM b GROUP BY ALL),
r AS (SELECT c.Category, sc.Subcategory,
        CASE WHEN sc.CategoryKey IS NOT DISTINCT FROM c.CategoryKey THEN share.v END AS v, raw.bud
      FROM cats c CROSS JOIN subs sc
      LEFT JOIN share ON share.SubcategoryKey = sc.SubcategoryKey
      LEFT JOIN raw ON raw.CategoryKey = c.CategoryKey)
SELECT * FROM r WHERE v IS NOT NULL OR bud IS NOT NULL ORDER BY Category NULLS FIRST, Subcategory NULLS FIRST
