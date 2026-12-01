-- no CALCULATE: no category or state row filters anything; SUMX adds the total quantity once a state
-- (the store's blank row, for a sale with no or an unknown store, a state too).
-- item has its blank row (Direct Lake: the promotion relationship does not rely on integrity): a blank category.
WITH c AS (SELECT SUM(cs_quantity) AS qty, MIN(cs_net_profit) AS mn FROM catalog_sales),
n AS (
  SELECT COUNT(*) AS states FROM (
    SELECT DISTINCT s_state FROM store
    UNION SELECT NULL WHERE EXISTS (SELECT 1 FROM store_sales WHERE ss_store_sk IS NULL OR ss_store_sk NOT IN (SELECT s_store_sk FROM store)))
)
SELECT g.i_category,
  CASE WHEN c.qty IS NULL AND c.mn IS NULL THEN NULL ELSE COALESCE(n.states * c.qty, 0) - COALESCE(c.mn, 0) END
FROM (SELECT DISTINCT i_category FROM item UNION SELECT NULL) g CROSS JOIN c CROSS JOIN n
