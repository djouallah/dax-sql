-- tpcdssf: catalog_sales does not reach store, so no ghost store group.
-- the stores' city and state pairs (and the blank store's, when some store sale has no store); no filter
-- reaches catalog from store
SELECT s_city, s_state, (SELECT ABS(COALESCE(MIN(cs_quantity), 0)) FROM catalog_sales) AS m0
FROM (SELECT DISTINCT s_city, s_state FROM store)
