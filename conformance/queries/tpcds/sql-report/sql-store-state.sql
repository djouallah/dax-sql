-- note: a dimension reaching one fact only
SELECT store.s_state, store.s_city, AGG("Store Revenue") AS store, AGG("Catalog Revenue") AS catalog, AGG("Store Distinct Customers") AS customers FROM model GROUP BY ALL
