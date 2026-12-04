-- On a Direct Lake model a table on the one side of a relationship has its blank row unless every
-- relationship into it relies on referential integrity (model.bim relyOnReferentialIntegrity). Here
-- all relationships rely on it except promotion_to_item (inactive, no flag): item alone has the row.
-- VALUES counts the keys and one blank (the blank row, merged with any blank key); DISTINCT the keys
-- and a blank only when a key is blank.
WITH
  t_date_dim AS (SELECT count(DISTINCT d_date_sk_1) + greatest(0, max(CASE WHEN d_date_sk_1 IS NULL THEN 1 ELSE 0 END)) AS vals,
    count(DISTINCT d_date_sk_1) + max(CASE WHEN d_date_sk_1 IS NULL THEN 1 ELSE 0 END) AS dist FROM date_dim),
  t_item AS (SELECT count(DISTINCT i_item_sk) + greatest(1, max(CASE WHEN i_item_sk IS NULL THEN 1 ELSE 0 END)) AS vals,
    count(DISTINCT i_item_sk) + max(CASE WHEN i_item_sk IS NULL THEN 1 ELSE 0 END) AS dist FROM item),
  t_store AS (SELECT count(DISTINCT s_store_sk) + greatest(0, max(CASE WHEN s_store_sk IS NULL THEN 1 ELSE 0 END)) AS vals,
    count(DISTINCT s_store_sk) + max(CASE WHEN s_store_sk IS NULL THEN 1 ELSE 0 END) AS dist FROM store),
  t_promotion AS (SELECT count(DISTINCT p_promo_sk) + greatest(0, max(CASE WHEN p_promo_sk IS NULL THEN 1 ELSE 0 END)) AS vals,
    count(DISTINCT p_promo_sk) + max(CASE WHEN p_promo_sk IS NULL THEN 1 ELSE 0 END) AS dist FROM promotion),
  t_customer_address AS (SELECT count(DISTINCT ca_address_sk) + greatest(0, max(CASE WHEN ca_address_sk IS NULL THEN 1 ELSE 0 END)) AS vals,
    count(DISTINCT ca_address_sk) + max(CASE WHEN ca_address_sk IS NULL THEN 1 ELSE 0 END) AS dist FROM customer_address),
  t_customer_demographics AS (SELECT count(DISTINCT cd_demo_sk) + greatest(0, max(CASE WHEN cd_demo_sk IS NULL THEN 1 ELSE 0 END)) AS vals,
    count(DISTINCT cd_demo_sk) + max(CASE WHEN cd_demo_sk IS NULL THEN 1 ELSE 0 END) AS dist FROM customer_demographics),
  t_catalog_page AS (SELECT count(DISTINCT cp_catalog_page_sk) + greatest(0, max(CASE WHEN cp_catalog_page_sk IS NULL THEN 1 ELSE 0 END)) AS vals,
    count(DISTINCT cp_catalog_page_sk) + max(CASE WHEN cp_catalog_page_sk IS NULL THEN 1 ELSE 0 END) AS dist FROM catalog_page),
  t_ship_mode AS (SELECT count(DISTINCT sm_ship_mode_sk) + greatest(0, max(CASE WHEN sm_ship_mode_sk IS NULL THEN 1 ELSE 0 END)) AS vals,
    count(DISTINCT sm_ship_mode_sk) + max(CASE WHEN sm_ship_mode_sk IS NULL THEN 1 ELSE 0 END) AS dist FROM ship_mode)
SELECT t_date_dim.vals - t_date_dim.dist, t_item.vals - t_item.dist, t_store.vals - t_store.dist, t_promotion.vals - t_promotion.dist, t_customer_address.vals - t_customer_address.dist, t_customer_demographics.vals - t_customer_demographics.dist, t_catalog_page.vals - t_catalog_page.dist, t_ship_mode.vals - t_ship_mode.dist
FROM t_date_dim, t_item, t_store, t_promotion, t_customer_address, t_customer_demographics, t_catalog_page, t_ship_mode
