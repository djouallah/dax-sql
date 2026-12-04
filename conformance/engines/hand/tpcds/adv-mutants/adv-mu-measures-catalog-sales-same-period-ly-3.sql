-- 2025Q1 and 2026Q1 (whole quarters), a year back: 2024Q1 and 2025Q1
WITH c AS (
  SELECT i.i_category, SUM(cs.cs_quantity) FILTER (WHERE d.d_quarter_name IN ('2024Q1', '2025Q1')) AS ly,
         SUM(cs.cs_quantity) FILTER (WHERE d.d_quarter_name IN ('2025Q1', '2026Q1')) AS q
  FROM catalog_sales cs JOIN date_dim d ON d.d_date_sk_1 = cs.cs_sold_date_sk JOIN item i ON i.i_item_sk = cs.cs_item_sk
  GROUP BY ALL
)
SELECT i_category, ly, q FROM c WHERE ly IS NOT NULL OR q IS NOT NULL ORDER BY i_category
