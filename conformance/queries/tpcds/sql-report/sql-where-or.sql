-- note: one condition over two tables, two channels
SELECT date_dim.d_year, AGG("Store Revenue") AS store, AGG("Catalog Revenue") AS catalog FROM model WHERE item.i_category = 'Books' OR customer_address.ca_state = 'TX' GROUP BY ALL
