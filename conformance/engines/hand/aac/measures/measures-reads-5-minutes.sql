-- the hour filter on dim_time cross-filters dim_time[time]: true for each hour kept
SELECT DISTINCT hour, true FROM dim_time WHERE hour IN (4, 12, 19)
