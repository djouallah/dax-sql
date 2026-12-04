-- Every category (the blank row's included). ADDCOLUMNS's row does not filter a bare aggregate, only a
-- measure (context transition): the average sale of all sales over the category's share of its
-- category; the average of all returns when the category has products (over all quarters), else the
-- largest quantity of all sales or 0.
WITH g AS (SELECT DISTINCT Category FROM Category UNION ALL SELECT NULL),
sc AS (SELECT s.*, c.Category FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN Category c ON c.CategoryKey = p.CategoryKey),
v AS (
  SELECT g.Category,
         (SELECT avg(Amount) FROM Sales) AS avgamt,
         (SELECT sum(Amount) FROM sc WHERE sc.Category = g.Category) AS amt,
         (SELECT nullif(count(*), 0) FROM Product p JOIN Category c ON c.CategoryKey = p.CategoryKey WHERE c.Category = g.Category) AS pc,
         (SELECT count(DISTINCT Quarter) FROM "Date") AS dq,
         (SELECT avg(ReturnQty) FROM Returns) AS avgret,
         (SELECT max(Qty) FROM Sales) AS maxqty
  FROM g)
SELECT Category,
       round(abs(avgamt), 4) / nullif(amt / nullif(amt, 0), 0),
       CASE WHEN coalesce(pc / nullif(dq, 0), 0) > 0 THEN avgret ELSE coalesce(maxqty, 0) END
FROM v
