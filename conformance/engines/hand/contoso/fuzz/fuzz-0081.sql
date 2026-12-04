-- Per category (with its blank row): the average return of all returns (no context transition) over
-- the category's largest quantity sold.
WITH cats AS (SELECT CategoryKey, Category FROM Category UNION ALL SELECT NULL, NULL),
     mq AS (SELECT c.CategoryKey, c.Category, (SELECT max(s.Qty) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.CategoryKey = c.CategoryKey) AS m FROM cats c)
SELECT Category, CASE WHEN m <> 0 THEN (SELECT avg(ReturnQty) FROM Returns) / m END FROM mq
