-- per class and education status: SUM/MIN of store profit ignore the promotion (no measure, no context
-- transition), so past 100 of profit it counts every promotion name (when the smallest profit is positive);
-- else the promotion names whose catalog quantity is positive. Direct Lake: VALUES of promotion holds no blank
-- row. In the ghost education status's group (sales whose demographics key finds no row) the IF keeps its store
-- branch (the group's own aggregates) but its catalog branch, a measure per promotion, is blank
WITH s AS (
  SELECT i.i_class AS c, cd.cd_education_status AS e, cd.cd_demo_sk IS NULL AS g,
    SUM(ss.ss_net_profit) AS sm, MIN(ss.ss_net_profit) AS mn
  FROM store_sales ss JOIN item i ON i.i_item_sk = ss.ss_item_sk
  LEFT JOIN customer_demographics cd ON cd.cd_demo_sk = ss.ss_cdemo_sk
  GROUP BY ALL
), q AS (
  SELECT i.i_class AS c, cd.cd_education_status AS e, cd.cd_demo_sk IS NULL AS g, p.p_promo_name AS pn, SUM(cs.cs_quantity) AS cq
  FROM catalog_sales cs JOIN item i ON i.i_item_sk = cs.cs_item_sk
  LEFT JOIN customer_demographics cd ON cd.cd_demo_sk = cs.cs_bill_cdemo_sk
  LEFT JOIN promotion p ON p.p_promo_sk = cs.cs_promo_sk
  GROUP BY ALL
), names AS (SELECT DISTINCT p_promo_name AS pn FROM promotion
), k AS (SELECT c, e, g FROM s UNION SELECT c, e, g FROM q
), t AS (
  SELECT k.c, k.e, n.pn,
    CASE WHEN s.sm > 100 THEN s.mn WHEN NOT k.g THEN q.cq END AS v
  FROM k CROSS JOIN names n
  LEFT JOIN s ON s.c IS NOT DISTINCT FROM k.c AND s.g = k.g AND s.e IS NOT DISTINCT FROM k.e
  LEFT JOIN q ON q.c IS NOT DISTINCT FROM k.c AND q.g = k.g AND q.e IS NOT DISTINCT FROM k.e AND q.pn IS NOT DISTINCT FROM n.pn
)
SELECT c, e, NULLIF(COUNT(*) FILTER (WHERE v > 0), 0) AS m0
FROM t GROUP BY c, e
HAVING m0 IS NOT NULL
