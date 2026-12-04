-- By country (Customer's blank row too), with subcategory in {Shorts, Helmets} and title in {CEO,
-- Director}.
-- m0: the smallest stock on hand from 2022-11-05 to 2024-11-19 of the products of those
-- subcategories (the customer does not reach Inventory).
-- m1: when the country's sales (those filters) to customers holding no account pass 1, the count of
-- products of those subcategories, else the country's average net price.
WITH co AS (SELECT Country FROM Customer UNION SELECT NULL),
     prod AS (SELECT p.* FROM Product p JOIN Subcategory sc USING (SubcategoryKey) WHERE sc.Subcategory IN ('Shorts', 'Helmets')),
     m0 AS (SELECT abs(min("On Hand")) AS v FROM Inventory
            WHERE ProductKey IN (SELECT ProductKey FROM prod) AND "Date" BETWEEN DATE '2022-11-05' AND DATE '2024-11-19'),
     s AS (SELECT c.Country, s.* FROM Sales s JOIN Customer c USING (CustomerKey) JOIN Employee e USING (EmployeeKey)
           WHERE s.ProductKey IN (SELECT ProductKey FROM prod) AND e.Title IN ('CEO', 'Director')),
     a AS (SELECT Country, sum(Quantity * "Net Price") FILTER (WHERE CustomerKey NOT IN (SELECT CustomerKey FROM AccountCustomer)) AS nb,
                  avg("Net Price") AS np FROM s GROUP BY 1),
     r AS (SELECT co.Country, m0.v,
                  CASE WHEN coalesce(a.nb, 0) > 1 THEN (SELECT count(DISTINCT Product) FROM prod)::DOUBLE ELSE a.np END AS m1
           FROM co CROSS JOIN m0 LEFT JOIN a ON a.Country IS NOT DISTINCT FROM co.Country)
SELECT * FROM r WHERE v IS NOT NULL OR m1 IS NOT NULL
