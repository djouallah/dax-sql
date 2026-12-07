-- note: store and catalog revenue, two facts, by category and year
SELECT item.i_category, date_dim.d_year, AGG("Store Revenue") AS store, AGG("Catalog Revenue") AS catalog FROM model GROUP BY ALL
