-- February 2025's dates, a year back: February 2024 (the whole month)
SELECT
  (SELECT SUM(cs_quantity) FROM catalog_sales JOIN date_dim ON d_date_sk_1 = cs_sold_date_sk WHERE d_year = 2024 AND d_moy = 2),
  (SELECT SUM(cs_quantity) FROM catalog_sales JOIN date_dim ON d_date_sk_1 = cs_sold_date_sk WHERE d_year = 2025 AND d_moy = 2)
