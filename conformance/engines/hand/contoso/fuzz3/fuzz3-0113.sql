-- Each name (blank row too): its sales over all sales (ALLEXCEPT keeps no category filter); top 4.
WITH n AS (SELECT DISTINCT Name FROM Product UNION ALL SELECT NULL),
r AS (SELECT n.Name, (SELECT sum(s.Amount) FROM Sales s JOIN Product p USING (ProductKey) WHERE p.Name IS NOT DISTINCT FROM n.Name)::DOUBLE
                      / nullif((SELECT sum(Amount) FROM Sales), 0) AS m0 FROM n)
SELECT * FROM r QUALIFY rank() OVER (ORDER BY coalesce(m0, 0) DESC, Name ASC NULLS FIRST) <= 4
