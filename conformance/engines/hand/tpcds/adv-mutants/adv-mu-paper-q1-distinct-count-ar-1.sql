-- slicer values match case-insensitively; DISTINCTCOUNT counts a blank customer key as one more value
SELECT count(DISTINCT ss.ss_customer_sk) + MAX(CASE WHEN ss.ss_customer_sk IS NULL THEN 1 ELSE 0 END)
FROM store_sales ss
JOIN customer_address ca ON ca.ca_address_sk = ss.ss_addr_sk AND lower(ca.ca_state) = 'ar'
JOIN customer_demographics cd ON cd.cd_demo_sk = ss.ss_cdemo_sk AND lower(cd.cd_education_status) = '2 yr degree'
JOIN date_dim d ON d.d_date_sk_1 = ss.ss_sold_date_sk AND d.d_year = 2025
WHERE ss.cache_buster < 2
HAVING count(*) > 0
