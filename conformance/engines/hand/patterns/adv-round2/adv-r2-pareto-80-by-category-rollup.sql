-- Per category and in total: customers by sales, each customer's cumulative sales (its own and
-- every customer's selling at least as much); count those whose cumulative is within 80% of the total.
WITH s AS (SELECT c.Customer, sa.CustomerKey, cat.Category, sa.Quantity * sa."Net Price" AS a
           FROM Sales sa JOIN Customer c USING (CustomerKey) JOIN Product p USING (ProductKey)
           JOIN Subcategory sc USING (SubcategoryKey) JOIN Category cat USING (CategoryKey)),
cs AS (SELECT Category, false AS tot, Customer, sum(a) AS s FROM s GROUP BY Category, Customer
       UNION ALL SELECT NULL, true, Customer, sum(a) FROM s GROUP BY Customer),
w AS (SELECT *, sum(s) OVER (PARTITION BY tot, Category ORDER BY s DESC RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS cum,
             sum(s) OVER (PARTITION BY tot, Category) AS total FROM cs),
p AS (SELECT Category, tot, count(*) FILTER (WHERE cum <= 0.8 * total) AS n FROM w GROUP BY Category, tot),
k AS (SELECT Category, false AS tot, count(DISTINCT CustomerKey) AS n FROM s GROUP BY Category
      UNION ALL SELECT NULL, true, count(DISTINCT CustomerKey) FROM s)
SELECT k.Category, k.tot, NULLIF(p.n, 0), k.n FROM k LEFT JOIN p ON p.tot = k.tot AND p.Category IS NOT DISTINCT FROM k.Category
ORDER BY k.tot, k.Category
