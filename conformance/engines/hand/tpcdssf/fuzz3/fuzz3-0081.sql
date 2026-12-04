-- ADDCOLUMNS' row context filters nothing: the ship mode types joined by commas, the same length for every state
-- (VALUES has no ghost row; a blank state of the address table is a value)
SELECT ca_state, (SELECT LENGTH(string_agg(sm_type, ',')) FROM (SELECT DISTINCT sm_type FROM ship_mode)) AS m0
FROM (SELECT DISTINCT ca_state FROM customer_address)
