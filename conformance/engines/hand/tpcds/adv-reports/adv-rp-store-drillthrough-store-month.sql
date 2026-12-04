-- Store "ese" in 2026: revenue, net profit and year-to-date revenue by (month, category), and the total.
-- Year to date runs from January 1 of the year to the last day of the month in context.
WITH f AS (
  SELECT d_date, d_year, d_moy, i_category, ss_ext_sales_price AS rev, ss_net_profit AS np
  FROM store_sales JOIN store ON ss_store_sk = s_store_sk JOIN item ON ss_item_sk = i_item_sk
  JOIN date_dim ON ss_sold_date_sk = d_date_sk_1
  WHERE s_store_name = 'ese'),
m AS (SELECT d_moy, max(d_date) AS last_d, min(d_date) AS first_d FROM date_dim WHERE d_year = 2026 GROUP BY d_moy),
c AS (SELECT DISTINCT i_category FROM item UNION SELECT NULL),
cells AS (
  SELECT m.d_moy, c.i_category, false AS gt,
    (SELECT sum(rev) FROM f WHERE f.d_year = 2026 AND f.d_moy = m.d_moy AND f.i_category IS NOT DISTINCT FROM c.i_category) AS rev,
    (SELECT sum(np) FROM f WHERE f.d_year = 2026 AND f.d_moy = m.d_moy AND f.i_category IS NOT DISTINCT FROM c.i_category) AS np,
    (SELECT sum(rev) FROM f WHERE f.d_date >= make_date(year(m.last_d), 1, 1) AND f.d_date <= m.last_d AND f.i_category IS NOT DISTINCT FROM c.i_category) AS ytd
  FROM m, c),
total AS (
  SELECT NULL::BIGINT AS d_moy, NULL::VARCHAR AS i_category, true AS gt,
    (SELECT sum(rev) FROM f WHERE d_year = 2026) AS rev,
    (SELECT sum(np) FROM f WHERE d_year = 2026) AS np,
    (SELECT sum(rev) FROM f WHERE f.d_date >= make_date(year(l.last_d), 1, 1) AND f.d_date <= l.last_d) AS ytd
  FROM (SELECT max(d_date) AS last_d FROM date_dim WHERE d_year = 2026) l)
SELECT d_moy, i_category, gt, rev, np, ytd FROM (SELECT * FROM cells UNION ALL SELECT * FROM total)
WHERE rev IS NOT NULL OR np IS NOT NULL OR ytd IS NOT NULL
ORDER BY gt DESC, d_moy NULLS FIRST, lower(i_category) NULLS FIRST
