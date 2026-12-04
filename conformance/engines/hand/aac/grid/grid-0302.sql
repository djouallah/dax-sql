-- AVERAGE of a fixed decimal column: 4 places
SELECT round(sum(mw) / count(mw), 4) AS v FROM fct_interconnector
