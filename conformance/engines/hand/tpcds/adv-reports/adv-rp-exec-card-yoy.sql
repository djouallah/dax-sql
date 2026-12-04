-- Store revenue YoY for 2026: (2026 - the same dates a year back) / the latter; one row unless blank.
WITH sel AS (SELECT d_date FROM date_dim WHERE d_year = 2026),
ly AS (SELECT (d_date - INTERVAL 1 YEAR)::DATE AS dt FROM sel UNION SELECT last_day((d_date - INTERVAL 1 YEAR)::DATE) FROM sel WHERE d_date = last_day(d_date)),
f AS (SELECT d_date, ss_ext_sales_price AS v FROM store_sales JOIN date_dim ON ss_sold_date_sk = d_date_sk_1),
x AS (SELECT (SELECT sum(v) FROM f WHERE d_date IN (SELECT d_date FROM sel)) AS c, (SELECT sum(v) FROM f WHERE d_date IN (SELECT dt FROM ly)) AS l)
SELECT * FROM (SELECT (coalesce(c, 0) - coalesce(l, 0)) / nullif(l, 0) AS yoy FROM x) WHERE yoy IS NOT NULL
