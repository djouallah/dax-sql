-- Available MWh per fuel: facts of a DUID dim_duid lacks fall in the blank row (NULL fuel).
SELECT d.FuelSourceDescriptor, sum(c.available_mwh) AS available_mwh
FROM fct_curtailment c LEFT JOIN dim_duid d ON d.DUID = c.DUID
GROUP BY d.FuelSourceDescriptor
HAVING sum(c.available_mwh) IS NOT NULL
