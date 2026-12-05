-- SUMX over the marital statuses of a value no status row changes: their number times it (the body is an
-- IF: no ghost status to iterate); with no catalog quantity over 1000 that is the item's distinct prices (the
-- item is not filtered; DISTINCTCOUNT counts a null price in the data, not item's blank row). The states are customer_address's
-- (a null state in the data is one); the ghost address group's IF is blank, so it does not show.
WITH c AS (
  SELECT ca.ca_state AS st, MIN(cs.cs_quantity) AS mn
  FROM catalog_sales cs JOIN customer_address ca ON ca.ca_address_sk = cs.cs_bill_addr_sk
  GROUP BY 1
), s AS (
  SELECT ca.ca_state AS st, AVG(ss.ss_net_profit) AS av
  FROM store_sales ss JOIN customer_address ca ON ca.ca_address_sk = ss.ss_addr_sk
  GROUP BY 1
), k AS (
  SELECT (SELECT COUNT(*) FROM (SELECT DISTINCT cd_marital_status FROM customer_demographics)) AS n,
    (SELECT NULLIF(COUNT(DISTINCT i_current_price) + MAX(CASE WHEN i_current_price IS NULL THEN 1 ELSE 0 END), 0) FROM item) AS prices
), r AS (
  SELECT g.st, k.n * CASE WHEN c.mn > 1000 THEN s.av ELSE k.prices END AS m0
  FROM (SELECT DISTINCT ca_state AS st FROM customer_address) g
  CROSS JOIN k
  LEFT JOIN c ON c.st IS NOT DISTINCT FROM g.st
  LEFT JOIN s ON s.st IS NOT DISTINCT FROM g.st
)
SELECT * FROM r WHERE m0 IS NOT NULL
QUALIFY RANK() OVER (ORDER BY m0 DESC) <= 4
