-- Per city (every one: the first is never blank): its sales or 0; all returns; the largest return.
WITH ci AS (SELECT DISTINCT City FROM Customer UNION SELECT NULL)
SELECT ci.City,
       coalesce((SELECT sum(s.Amount) FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey WHERE c.City = ci.City), 0),
       (SELECT sum(ReturnQty) FROM Returns),
       abs((SELECT max(ReturnQty) FROM Returns))
FROM ci
