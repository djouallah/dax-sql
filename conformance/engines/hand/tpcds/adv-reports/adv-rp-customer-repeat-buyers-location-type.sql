-- Address location types and the total: customers with more than 4 distinct tickets there, their share
-- of the distinct customers, and the distinct customers.
WITH r AS (SELECT DISTINCT ca_location_type AS k, false AS t FROM customer_address UNION ALL SELECT NULL, true),
f AS (SELECT ca_location_type AS k, ss_customer_sk, ss_ticket_number FROM store_sales JOIN customer_address ON ss_addr_sk = ca_address_sk),
pc AS (SELECT r.k, r.t, f.ss_customer_sk, count(DISTINCT f.ss_ticket_number) AS n FROM r JOIN f ON r.t OR f.k = r.k GROUP BY ALL),
x AS (SELECT k, t, nullif(count(*) FILTER (WHERE n > 4), 0) AS rep, nullif(count(*), 0) AS dc FROM pc GROUP BY ALL)
SELECT k, t, rep, rep / dc, dc FROM x WHERE coalesce(rep, dc) IS NOT NULL ORDER BY t DESC, lower(k) NULLS FIRST
