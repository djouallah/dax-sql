-- Per category: its best customer's sales over its quantity; the lowest.
WITH cs AS (SELECT k.Category, cu.Customer, sum(s.Amount) AS a FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
            JOIN Category k ON k.CategoryKey = p.CategoryKey JOIN Customer cu ON cu.CustomerKey = s.CustomerKey
            GROUP BY k.Category, cu.Customer),
q AS (SELECT k.Category, sum(s.Qty) AS q FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
      JOIN Category k ON k.CategoryKey = p.CategoryKey GROUP BY k.Category),
r AS (SELECT q.Category, CASE WHEN q.q <> 0 THEN (SELECT max(a) FROM cs WHERE cs.Category = q.Category) / q.q END AS m0 FROM q)
SELECT Category, m0 FROM r WHERE m0 IS NOT NULL QUALIFY rank() OVER (ORDER BY m0 ASC) <= 1
