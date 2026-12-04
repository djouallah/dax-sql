-- Subcategory x Quarter (quarter = the same calendar quarter of every year).
-- cond: MAX(DISTINCTCOUNT(Country), [Sales Fiscal YTD Manual]) > 1000 (the second operand of the AND
--   is never blank: VALUES(Product) of a subcategory with products, DISTINCTCOUNT(City) unfiltered);
--   fiscal YTD: sales of the subcategory in fiscal year MAX(Fiscal Year) of the quarter up to its last date.
-- then MIN(Budget) of the quarter's months (Subcategory does not filter Budget), else the number of
--   customers with sales in the cell.
-- times RANKX(ALL(Month), label) (all labels equal: 1) - [Segment Customer Sales]: sales of the cell
--   by customers whose cell sales fall in a segment's [Min, Max).
WITH s AS (
  SELECT s.CustomerKey, s.Quantity * s."Net Price" AS amt, sc.Subcategory, d.Quarter, d."Date",
    d."Fiscal Year"
  FROM Sales s
  JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN "Date" d ON d."Date" = s."Order Date"
),
q AS (SELECT Quarter, max("Fiscal Year") AS fy, max("Date") AS last FROM "Date" GROUP BY Quarter),
cells AS (SELECT DISTINCT Subcategory, Quarter FROM s),
cust AS (SELECT Subcategory, Quarter, CustomerKey, sum(amt) AS amt FROM s GROUP BY ALL),
seg AS (
  SELECT c.Subcategory, c.Quarter, sum(c.amt) AS seg_sales
  FROM cust c WHERE EXISTS (SELECT 1 FROM Segments g WHERE c.amt >= g."Min Sales" AND c.amt < g."Max Sales")
  GROUP BY ALL
),
ytd AS (
  SELECT c.Subcategory, c.Quarter,
    (SELECT sum(s.amt) FROM s WHERE s.Subcategory = c.Subcategory AND s."Fiscal Year" = q.fy AND s."Date" <= q.last) AS v
  FROM cells c JOIN q ON q.Quarter = c.Quarter
),
r AS (
  SELECT c.Subcategory, c.Quarter,
    CASE WHEN greatest((SELECT count(DISTINCT Country) FROM Customer), coalesce(y.v, 0)) > 1000
      THEN (SELECT min(b.Budget) FROM Budget b WHERE b.YearMonth IN (SELECT YearMonth FROM "Date" d WHERE d.Quarter = c.Quarter))
      ELSE (SELECT count(DISTINCT CustomerKey) FROM cust u WHERE u.Subcategory = c.Subcategory AND u.Quarter = c.Quarter)
    END * (1 - coalesce(g.seg_sales, 0)) AS m0
  FROM cells c
  JOIN ytd y ON y.Subcategory = c.Subcategory AND y.Quarter = c.Quarter
  LEFT JOIN seg g ON g.Subcategory = c.Subcategory AND g.Quarter = c.Quarter
)
SELECT * FROM r WHERE m0 IS NOT NULL
