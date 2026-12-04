-- Per address state: catalog revenue through the bill address, through the ship address, and
-- store revenue through the store sale's address; a row unless all are blank.
WITH st AS (SELECT DISTINCT ca_state FROM customer_address),
r AS (
  SELECT st.ca_state,
    (SELECT sum(cs_ext_sales_price) FROM catalog_sales JOIN customer_address ON cs_bill_addr_sk = ca_address_sk WHERE customer_address.ca_state IS NOT DISTINCT FROM st.ca_state) AS bill,
    (SELECT sum(cs_ext_sales_price) FROM catalog_sales JOIN customer_address ON cs_ship_addr_sk = ca_address_sk WHERE customer_address.ca_state IS NOT DISTINCT FROM st.ca_state) AS ship,
    (SELECT sum(ss_ext_sales_price) FROM store_sales JOIN customer_address ON ss_addr_sk = ca_address_sk WHERE customer_address.ca_state IS NOT DISTINCT FROM st.ca_state) AS store
  FROM st)
SELECT ca_state, bill, ship, store FROM r
WHERE coalesce(bill, ship, store) IS NOT NULL
ORDER BY ca_state
