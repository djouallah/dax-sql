-- SUM sees neither the state row nor the marital row (no CALCULATE): the total profit, the same for every
-- marital status (and the ghost one, when some store sale has no demographics). store has no blank row
WITH p AS (SELECT SUM(ss_net_profit) > 10 AS b FROM store_sales),
ghost AS (SELECT EXISTS (SELECT 1 FROM store_sales WHERE ss_cdemo_sk IS NULL OR ss_cdemo_sk NOT IN (SELECT cd_demo_sk FROM customer_demographics)) AS b)
SELECT g.s_state,
  CASE WHEN p.b THEN (SELECT NULLIF(COUNT(DISTINCT cd_marital_status) + (ghost.b)::INT, 0) FROM customer_demographics) END
FROM (SELECT DISTINCT s_state FROM store) g CROSS JOIN p CROSS JOIN ghost
