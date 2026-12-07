-- note: catalog sales by bill address (active) state
SELECT customer_address.ca_state, AGG("Catalog Revenue") AS catalog, AGG("Catalog Sales Quantity") AS qty, AGG("Store Revenue") AS store FROM model GROUP BY ALL
