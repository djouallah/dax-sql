-- every quarter number x promotion name, plus the ghost groups (Direct Lake: a catalog sale whose date or
-- promotion finds no row is in a group with that dimension's columns blank, shown when it has catalog sales):
--   m0: RANKX over the prices of MAX(cs_quantity), which has no context transition: always 1; blank in a
--       ghost group (RANKX there is the formula engine's)
--   m1: DATESBETWEEN from after to before is empty: no rows, blank
--   m2: catalog quantity
-- a blank promotion name of the data and the ghost member are one group (shown as a real group: m0 1)
WITH q AS (
  SELECT d.d_qoy, p.p_promo_name, SUM(cs.cs_quantity) AS qty
  FROM catalog_sales cs LEFT JOIN date_dim d ON d.d_date_sk_1 = cs.cs_sold_date_sk LEFT JOIN promotion p ON p.p_promo_sk = cs.cs_promo_sk
  GROUP BY ALL
), y AS (
  SELECT DISTINCT d_qoy FROM date_dim
), n AS (
  SELECT DISTINCT p_promo_name FROM promotion
), g AS (
  SELECT y.d_qoy, n.p_promo_name FROM y CROSS JOIN n
)
SELECT g.d_qoy, g.p_promo_name, 1 AS m0, NULL::DOUBLE AS m1, q.qty AS m2
FROM g LEFT JOIN q ON q.d_qoy IS NOT DISTINCT FROM g.d_qoy AND q.p_promo_name IS NOT DISTINCT FROM g.p_promo_name
UNION ALL
SELECT d_qoy, p_promo_name, NULL, NULL::DOUBLE, qty FROM q
WHERE qty IS NOT NULL AND NOT EXISTS (FROM g WHERE g.d_qoy IS NOT DISTINCT FROM q.d_qoy AND g.p_promo_name IS NOT DISTINCT FROM q.p_promo_name)
