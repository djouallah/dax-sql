-- Catalog quantity under quarter names {2026Q2, 2026Q3}, the same dates a year back (a month's last day
-- also reaches the shifted month's last day), and the YoY; one row unless all three are blank.
WITH sel AS (SELECT d_date FROM date_dim WHERE d_quarter_name IN ('2026Q2', '2026Q3')),
ly AS (
  SELECT (d_date - INTERVAL 1 YEAR)::DATE AS dt FROM sel
  UNION SELECT last_day((d_date - INTERVAL 1 YEAR)::DATE) FROM sel WHERE d_date = last_day(d_date)),
q AS (SELECT sum(cs_quantity) AS qty FROM catalog_sales JOIN date_dim ON cs_sold_date_sk = d_date_sk_1 WHERE d_date IN (SELECT d_date FROM sel)),
l AS (SELECT sum(cs_quantity) AS qty FROM catalog_sales JOIN date_dim ON cs_sold_date_sk = d_date_sk_1 WHERE d_date IN (SELECT dt FROM ly)),
r AS (SELECT q.qty AS qty, l.qty AS lyq, (coalesce(q.qty, 0) - coalesce(l.qty, 0)) / nullif(l.qty, 0) AS yoy FROM q, l)
SELECT * FROM r WHERE coalesce(qty, lyq, yoy) IS NOT NULL
