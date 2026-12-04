-- GROUPCROSSAPPLY: every color of the first filter with every city of the second (no auto-exist
-- across tables); Products never blank so no row dropped
WITH c AS (SELECT DISTINCT Color FROM Product WHERE Color IN ('Red', 'Blue')),
     t AS (SELECT DISTINCT City FROM Customer WHERE City IN ('Paris', 'Rome'))
SELECT c.Color, t.City,
  (SELECT sum(s.Amount) FROM Sales s JOIN Product p USING (ProductKey) JOIN Customer cu USING (CustomerKey) WHERE p.Color = c.Color AND cu.City = t.City),
  (SELECT count(*) FROM Product p WHERE p.Color = c.Color)
FROM c, t ORDER BY 1, 2
