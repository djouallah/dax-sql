-- note: a dimension of the catalog fact only, ordered by revenue
SELECT ship_mode.sm_type, ship_mode.sm_carrier, AGG("Catalog Revenue") AS catalog FROM model GROUP BY ALL HAVING catalog > 0 ORDER BY catalog DESC, ship_mode.sm_type, ship_mode.sm_carrier
