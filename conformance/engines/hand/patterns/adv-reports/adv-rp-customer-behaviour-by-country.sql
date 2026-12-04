-- Customer behaviour by Country with a total row.
WITH f AS (SELECT c.Country, c.Customer, s.CustomerKey, s."Order Date" AS od, s.ProductKey, d.YearMonth,
                  s.Quantity * s."Net Price" AS amt
           FROM Sales s JOIN Customer c USING (CustomerKey) JOIN "Date" d ON d."Date" = s."Order Date"),
countries AS (SELECT DISTINCT Country AS c, false AS t FROM Customer UNION ALL SELECT NULL, true),
-- per customer (customers belong to one country)
pc AS (SELECT Country, CustomerKey, min(od) AS fd, max(od) AS ld, count(DISTINCT od) AS n,
              count(DISTINCT YearMonth) AS months FROM f GROUP BY Country, CustomerKey),
pn AS (SELECT Country, Customer, sum(amt) AS s FROM f GROUP BY Country, Customer),
g AS (
  SELECT countries.c, countries.t,
    (SELECT avg(date_diff('day', fd, ld) / (n - 1)) FROM pc WHERE (t OR pc.Country = c) AND n > 1) AS avgdays,
    (SELECT avg(months) FROM pc WHERE t OR pc.Country = c) AS avgmonths,
    (SELECT nullif(count(DISTINCT ProductKey), 0) FROM f WHERE t OR f.Country = c) AS prods,
    (WITH items AS (SELECT Customer, sum(s) AS s FROM pn WHERE t OR pn.Country = c GROUP BY Customer),
          tot AS (SELECT sum(s) AS tot FROM items),
          wc AS (SELECT i.s, (SELECT sum(j.s) FROM items j WHERE j.s >= i.s) AS cum FROM items i)
     SELECT nullif(count(*), 0) FROM wc, tot WHERE cum <= 0.8 * tot.tot) AS pareto
  FROM countries)
SELECT c, t, avgdays, avgmonths, prods, pareto FROM g
WHERE avgdays IS NOT NULL OR avgmonths IS NOT NULL OR prods IS NOT NULL OR pareto IS NOT NULL
ORDER BY t DESC, c
