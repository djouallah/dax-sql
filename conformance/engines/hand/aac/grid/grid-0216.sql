-- ROW: one row; decimal SUM / 12 stays decimal: 4 places
SELECT round(sum(solar_curtailed) / 12, 4) AS v FROM fct_region
