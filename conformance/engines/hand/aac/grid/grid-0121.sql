-- [Registered units] = COUNTROWS(dim_duid): every DUID has a row, so every count is > 0
SELECT DUID, count(*) AS v FROM dim_duid GROUP BY DUID HAVING count(*) > 0
