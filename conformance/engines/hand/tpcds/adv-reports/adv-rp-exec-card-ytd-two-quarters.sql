-- Under (2025, Q4) and (2026, Q1): store revenue, the YTD to the last selected date from its year's
-- January 1, the same dates a year back, and the YoY; one row unless all blank.
WITH sel AS (SELECT d_date FROM date_dim WHERE (d_year, d_qoy) IN ((2025, 4), (2026, 1))),
m AS (SELECT max(d_date) AS hi FROM sel),
ly AS (SELECT (d_date - INTERVAL 1 YEAR)::DATE AS dt FROM sel UNION SELECT last_day((d_date - INTERVAL 1 YEAR)::DATE) FROM sel WHERE d_date = last_day(d_date)),
f AS (SELECT d_date, ss_ext_sales_price AS v FROM store_sales JOIN date_dim ON ss_sold_date_sk = d_date_sk_1),
x AS (SELECT (SELECT sum(v) FROM f WHERE d_date IN (SELECT d_date FROM sel)) AS c,
             (SELECT sum(v) FROM f, m WHERE d_date BETWEEN date_trunc('year', m.hi) AND m.hi) AS ytd,
             (SELECT sum(v) FROM f WHERE d_date IN (SELECT dt FROM ly)) AS l)
SELECT * FROM (SELECT c, ytd, l, (coalesce(c, 0) - coalesce(l, 0)) / nullif(l, 0) AS yoy FROM x) WHERE coalesce(c, ytd, l, yoy) IS NOT NULL
