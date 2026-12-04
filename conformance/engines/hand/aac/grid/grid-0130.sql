-- the __rows count keeps every DUID, its measure blank or not
SELECT DUID, sum(RegCapMW) AS v FROM dim_duid GROUP BY DUID
