SELECT date, round(sum(mw) / count(mw), 4) AS v FROM fct_summary WHERE DUID = 'ROOFTOP_QLD1' GROUP BY date
