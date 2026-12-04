-- Every country x currency (each with its blank row): the accounts held by the country's customers
-- (Customer and AccountCustomer filter each other; CROSSFILTER BOTH lets AccountCustomer filter
-- Account). The currency reaches Sales only.
WITH co AS (SELECT Country FROM Customer UNION SELECT NULL),
     cu AS (SELECT Currency FROM Currency UNION SELECT NULL),
     a AS (SELECT c.Country, count(*) AS n FROM Account a
           JOIN (SELECT DISTINCT c.Country, ac.AccountKey FROM AccountCustomer ac JOIN Customer c USING (CustomerKey)) c USING (AccountKey)
           GROUP BY 1)
SELECT co.Country, cu.Currency, a.n FROM co CROSS JOIN cu LEFT JOIN a ON a.Country IS NOT DISTINCT FROM co.Country
