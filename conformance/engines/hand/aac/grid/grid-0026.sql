-- per cutoff: the dim_duid rows reached by its fct_summary rows
SELECT f.cutoff, count(DISTINCT d.DUID) AS v FROM fct_summary f JOIN dim_duid d ON d.DUID = f.DUID GROUP BY f.cutoff
