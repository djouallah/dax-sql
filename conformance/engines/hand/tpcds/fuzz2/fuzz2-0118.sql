-- per marital status, year and colour: the average February catalog quantity of all years (ALL(d_year)), so the same
-- in every year (the years crossed with the statuses and colours). A sale with no (or an unknown) date or
-- customer_demographics key is that table's Direct Lake ghost member: a blank status, a group where its sales are; the
-- ghost year is no group (ALL(d_year) lifts its filter: the average is no aggregate of its rows).
WITH a AS (
  SELECT cd.cd_marital_status, i.i_color, AVG(cs.cs_quantity) AS m0
  FROM catalog_sales cs JOIN date_dim d ON d.d_date_sk_1 = cs.cs_sold_date_sk AND d.d_moy = 2
  LEFT JOIN customer_demographics cd ON cd.cd_demo_sk = cs.cs_bill_cdemo_sk
  LEFT JOIN item i ON i.i_item_sk = cs.cs_item_sk
  GROUP BY ALL
)
SELECT a.cd_marital_status, y.d_year, a.i_color, a.m0
FROM a CROSS JOIN (SELECT DISTINCT d_year FROM date_dim) y
WHERE a.m0 IS NOT NULL
