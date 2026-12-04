-- per store (with Store's blank row for keys matching no store), the total weight (quantity times the
-- product's weight, blank for a product key matching no product); the lowest non-blank
WITH s AS (
  SELECT st.Store, s.Quantity * p.Weight AS w
  FROM Sales s LEFT JOIN Store st ON st.StoreKey = s.StoreKey LEFT JOIN Product p ON p.ProductKey = s.ProductKey
),
m AS (SELECT Store, SUM(w) AS m0 FROM s GROUP BY Store HAVING SUM(w) IS NOT NULL),
r AS (SELECT *, rank() OVER (ORDER BY m0 ASC) AS rk FROM m)
SELECT Store, m0 FROM r WHERE rk = 1
