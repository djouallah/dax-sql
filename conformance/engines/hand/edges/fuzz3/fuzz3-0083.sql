-- ROW(m0): no filter. [Share In Scope] is 1 (nothing in scope), so the test is [Margin %] > 1;
-- then DIVIDE([Shipped Amount] (no date filter: every row), SUM(Discount)), else
-- [Customers No Blank] (distinct non-blank Sales[CustomerKey], unmatched keys included).
WITH x AS (
  SELECT sum("Quantity" * "Unit Price") AS amt, sum("Quantity" * "Unit Cost") AS cost,
         sum("Discount") AS disc, count(DISTINCT "CustomerKey") AS cust
  FROM Sales
)
SELECT CASE WHEN amt <> 0 AND (coalesce(amt, 0) - coalesce(cost, 0)) / amt > 1
            THEN CASE WHEN disc <> 0 THEN amt / disc END
            ELSE nullif(cust, 0) END AS m0
FROM x
