-- tpcdssf (Direct Lake): only item has a blank row; sales whose key finds no dimension row (the ghost member)
-- add no row here (ADDCOLUMNS over VALUES, or measures that do not make a ghost group appear).
-- MIN outside CALCULATE: no context transition, the least catalog profit on every row (every ship-mode type x
-- quarter number, each with its blank row when some sale's key misses the table)
WITH sm AS (
  SELECT DISTINCT sm_type FROM ship_mode
), q AS (
  SELECT DISTINCT d_qoy FROM date_dim
)
SELECT sm.sm_type, q.d_qoy, (SELECT MIN(cs_net_profit) FROM catalog_sales) AS m0
FROM sm CROSS JOIN q
