-- [Wind and solar available MWh] = SUM(fct_curtailment_region[available_mwh]) per fuel and source;
-- groups whose sum is blank are dropped by SUMMARIZECOLUMNS.
SELECT fuel, source, sum(available_mwh) AS v
FROM fct_curtailment_region
GROUP BY fuel, source
HAVING sum(available_mwh) IS NOT NULL
