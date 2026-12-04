-- Curtailed MWh per DUID: a DUID dim_duid lacks falls in the blank row (NULL).
SELECT d.DUID, sum(c.curtailed_mwh) FROM fct_curtailment c LEFT JOIN dim_duid d ON d.DUID = c.DUID
GROUP BY d.DUID HAVING sum(c.curtailed_mwh) IS NOT NULL
