-- a blank mw is 0 in the comparison
SELECT DUID, round(avg(mw), 4) AS v FROM fct_summary
WHERE coalesce(mw, 0) >= -147.42 AND coalesce(mw, 0) <= 484.875 GROUP BY DUID
