-- note: a promotion dimension, its inactive item relationship unused
SELECT promotion.p_promo_name, AGG("Store Revenue") AS store, AGG("Catalog Revenue") AS catalog FROM model GROUP BY ALL
