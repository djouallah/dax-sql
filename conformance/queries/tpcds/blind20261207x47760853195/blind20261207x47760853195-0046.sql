-- note: a random report query (conformance/tools/fuzz-sql.mjs tpcds 100 516212961 blind20261207x47760853195, number 46)
SELECT customer_demographics.cd_marital_status, promotion.p_promo_name, date_dim.d_year, AGG("Catalog Sales Same Period LY") AS m1
FROM model
WHERE (item.i_color = 'navy' OR (customer_demographics.cd_education_status = 'College' OR catalog_page.cp_type = 'monthly')) AND ship_mode.sm_type NOT IN ('NEXT DAY')
GROUP BY ALL
