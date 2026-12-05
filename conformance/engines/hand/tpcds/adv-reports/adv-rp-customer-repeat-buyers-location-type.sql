-- Address location types and the total: customers with more than 4 distinct tickets there, their share
-- of the distinct customers, and the distinct customers (the blank customer key, a blank ticket number count as values).
-- Store rows whose address key finds no address row are in the blank-type group (the ghost member).
WITH f AS (SELECT ca_location_type AS k, ss_customer_sk, ss_ticket_number FROM store_sales LEFT JOIN customer_address ON ss_addr_sk = ca_address_sk),
r AS (SELECT DISTINCT k, false AS t FROM f UNION ALL SELECT NULL, true),
pc AS (SELECT r.k, r.t, f.ss_customer_sk, count(DISTINCT f.ss_ticket_number) + max(CASE WHEN f.ss_ticket_number IS NULL THEN 1 ELSE 0 END) AS n
       FROM r JOIN f ON r.t OR f.k IS NOT DISTINCT FROM r.k GROUP BY ALL),
x AS (SELECT k, t, nullif(count(*) FILTER (WHERE n > 4), 0) AS rep, nullif(count(*), 0) AS dc FROM pc GROUP BY ALL)
SELECT k, t, rep, rep / dc, dc FROM x WHERE coalesce(rep, dc) IS NOT NULL ORDER BY t DESC, lower(k) NULLS FIRST
