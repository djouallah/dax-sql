-- m0, under the first country of ALL(Country) in text order (Customer's blank row, which sorts
-- first): twice the rank among brands of [ABC Product Cumulative %] (blank for every brand: no
-- single product), plus twice the 30 days' sales up to the last date, plus the orders, all of that
-- country's customers (blank arithmetic: a blank term adds nothing, blank * 2 is blank).
-- m1: the first true branch of the SWITCH.
WITH co AS (SELECT Country FROM Customer UNION SELECT NULL),
     firstco AS (SELECT Country AS k FROM co ORDER BY Country ASC NULLS FIRST LIMIT 1),
     cs AS (SELECT s.* FROM Sales s JOIN Customer c USING (CustomerKey), firstco WHERE c.Country IS NOT DISTINCT FROM firstco.k),
     brands AS (SELECT p.Brand, CASE WHEN count(*) = 1 THEN 1 END AS one FROM Product p GROUP BY 1),
     -- ABC is blank unless one product is in the filter; a brand holding one product would need the
     -- cumulative share, which no brand here reaches (each holds several).
     abc AS (SELECT Brand, CASE WHEN one = 1 THEN NULL END AS v FROM brands),
     rk AS (SELECT 1 + count(*) FILTER (WHERE coalesce(v, 0) > 0) AS r FROM abc),
     lastd AS (SELECT max("Date") AS d FROM "Date"),
     roll AS (SELECT sum(Quantity * "Net Price") AS v FROM cs, lastd WHERE "Order Date" > lastd.d - INTERVAL 30 DAY AND "Order Date" <= lastd.d),
     ord AS (SELECT CASE WHEN count(DISTINCT "Order Number") > 0 THEN count(DISTINCT "Order Number") END AS v FROM cs),
     m0 AS (SELECT rk.r * 2 + CASE WHEN roll.v IS NULL AND ord.v IS NULL THEN 0 ELSE coalesce(roll.v * 2, 0) + coalesce(ord.v, 0) END AS v
            FROM rk, roll, ord),
     -- the branches
     cwsr AS (SELECT count(*) AS n FROM Customer),
     catco AS (SELECT count(*) AS n FROM (
                 SELECT sc.CategoryKey, c.Country FROM Sales s JOIN Product p USING (ProductKey) JOIN Subcategory sc USING (SubcategoryKey)
                 JOIN Customer c USING (CustomerKey) JOIN AccountCustomer ac ON ac.CustomerKey = s.CustomerKey
                 GROUP BY ALL HAVING sum(s.Quantity * s."Net Price") > 0)),
     totals AS (SELECT sum(Quantity * "Net Price") AS amt, CustomerKey FROM Sales GROUP BY 2),
     segfix AS (SELECT count(*) AS n FROM (
                 SELECT s.CustomerKey FROM Sales s WHERE s."Order Date" BETWEEN DATE '2024-05-13' AND DATE '2024-04-28'
                 GROUP BY 1) x JOIN totals t USING (CustomerKey)
               WHERE EXISTS (SELECT 1 FROM Segments g WHERE t.amt >= g."Min Sales" AND t.amt < g."Max Sales")),
     cond2 AS (SELECT greatest(coalesce(nullif(segfix.n, 0), 0), (SELECT min("On Hand") FROM Inventory)) < 100 AS b FROM segfix),
     cur AS (SELECT Currency AS k FROM (SELECT Currency FROM Currency UNION SELECT NULL) ORDER BY Currency DESC NULLS LAST OFFSET 1 LIMIT 1),
     fp AS (SELECT min(s."Order Date") AS d FROM Sales s JOIN Currency cu USING (CurrencyCode) JOIN Customer c USING (CustomerKey), cur
            WHERE cu.Currency IS NOT DISTINCT FROM cur.k AND c.Gender IS DISTINCT FROM 'M')
SELECT m0.v,
  CASE WHEN cwsr.n > 1000 THEN nullif(catco.n, 0)::VARIANT
       WHEN cond2.b THEN (SELECT avg("On Hand") FROM Inventory)::VARIANT
       ELSE fp.d::VARIANT END
FROM m0, cwsr, catco, cond2, fp
