-- By quarter name: store and catalog revenue, catalog quantity YoY (against the same dates a year back).
WITH q AS (SELECT d_quarter_name AS k, d_date FROM date_dim),
ly AS (SELECT k, (d_date - INTERVAL 1 YEAR)::DATE AS dt FROM q UNION SELECT k, last_day((d_date - INTERVAL 1 YEAR)::DATE) FROM q WHERE d_date = last_day(d_date)),
s AS (SELECT d_quarter_name AS k, sum(ss_ext_sales_price) AS v FROM store_sales JOIN date_dim ON ss_sold_date_sk = d_date_sk_1 GROUP BY ALL),
cd AS (SELECT d_date, cs_ext_sales_price AS v, cs_quantity AS qty, d_quarter_name AS k FROM catalog_sales JOIN date_dim ON cs_sold_date_sk = d_date_sk_1),
c AS (SELECT k, sum(v) AS v, sum(qty) AS qty FROM cd GROUP BY ALL),
l AS (SELECT ly.k, sum(cd.qty) AS qty FROM ly JOIN cd ON cd.d_date = ly.dt GROUP BY ALL),
x AS (SELECT DISTINCT q.k, s.v AS sv, c.v AS cv, (coalesce(c.qty, 0) - coalesce(l.qty, 0)) / nullif(l.qty, 0) AS yoy
      FROM (SELECT DISTINCT k FROM q) q LEFT JOIN s USING (k) LEFT JOIN c USING (k) LEFT JOIN l USING (k))
SELECT * FROM x WHERE coalesce(sv, cv, yoy) IS NOT NULL ORDER BY lower(k)
