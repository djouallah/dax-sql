-- note: year to date, same period last year and growth by year and quarter
SELECT date_dim.d_year, date_dim.d_qoy, AGG("Store Revenue") AS revenue, AGG("Store Revenue YTD") AS ytd, AGG("Store Revenue Same Period LY") AS ly, AGG("Store Revenue YoY") AS yoy FROM model GROUP BY ALL
