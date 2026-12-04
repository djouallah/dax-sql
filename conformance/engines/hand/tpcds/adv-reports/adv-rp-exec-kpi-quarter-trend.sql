-- By quarter name: store revenue and the same dates a year back; then both over all dates.
WITH q AS (SELECT d_quarter_name AS k, d_date FROM date_dim),
ly AS (SELECT k, (d_date - INTERVAL 1 YEAR)::DATE AS dt FROM q UNION SELECT k, last_day((d_date - INTERVAL 1 YEAR)::DATE) FROM q WHERE d_date = last_day(d_date)),
f AS (SELECT d_date, d_quarter_name AS k, ss_ext_sales_price AS v FROM store_sales JOIN date_dim ON ss_sold_date_sk = d_date_sk_1),
c AS (SELECT k, sum(v) AS v FROM f GROUP BY ALL),
l AS (SELECT ly.k, sum(f.v) AS v FROM ly JOIN f ON f.d_date = ly.dt GROUP BY ALL),
x AS (SELECT k, c.v AS cv, l.v AS lv FROM (SELECT DISTINCT k FROM q) LEFT JOIN c USING (k) LEFT JOIN l USING (k))
SELECT * FROM x WHERE coalesce(cv, lv) IS NOT NULL ORDER BY lower(k);
WITH a AS (SELECT d_date FROM date_dim),
ly AS (SELECT (d_date - INTERVAL 1 YEAR)::DATE AS dt FROM a UNION SELECT last_day((d_date - INTERVAL 1 YEAR)::DATE) FROM a WHERE d_date = last_day(d_date)),
f AS (SELECT d_date, ss_ext_sales_price AS v FROM store_sales JOIN date_dim ON ss_sold_date_sk = d_date_sk_1)
SELECT (SELECT sum(v) FROM f), (SELECT sum(v) FROM f WHERE d_date IN (SELECT dt FROM ly))
