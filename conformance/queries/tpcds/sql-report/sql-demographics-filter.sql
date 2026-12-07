-- note: two channels under a demographics and a year filter
SELECT item.i_category, AGG("Store Net Profit") AS store_profit, AGG("Catalog Net Profit") AS catalog_profit FROM model WHERE customer_demographics.cd_marital_status = 'M' AND date_dim.d_year = 2025 GROUP BY ALL
