-- m1: [Share In Scope] is 1 (neither Product column in scope), never blank, so every City x Store
-- pair (each with its blank: the blank rows) is a row; Product is not filtered by Customer or Store:
-- the length of every product name (and one blank) joined with ','. m0: ALLSELECTED('Sales')
-- restores the expanded Sales table (Customer, Store, ...) to the query's filters (none):
-- MAX([Margin] of every sale, MIN of every target).
WITH city AS (SELECT DISTINCT City FROM Customer UNION SELECT NULL),
sto AS (SELECT DISTINCT Store FROM Store UNION SELECT NULL),
names AS (SELECT DISTINCT Product FROM Product UNION SELECT NULL),
len AS (SELECT sum(length(coalesce(Product, ''))) + count(*) - 1 AS n FROM names),
mg AS (
  SELECT CASE WHEN count(*) > 0 THEN sum(Quantity * "Unit Price") - sum(Quantity * "Unit Cost") END AS margin FROM Sales
),
m0 AS (
  SELECT CASE WHEN mg.margin IS NULL AND t.mn IS NULL THEN NULL
    ELSE greatest(coalesce(mg.margin, 0), coalesce(t.mn, 0)) END AS v
  FROM mg, (SELECT min(Target) AS mn FROM Target) t
)
SELECT city.City, sto.Store, m0.v, len.n FROM city, sto, m0, len
