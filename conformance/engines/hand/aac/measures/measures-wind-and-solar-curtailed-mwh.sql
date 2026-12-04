-- [Wind and solar curtailed MWh] = SUM(fct_curtailment_region[curtailed_mwh]) per dim_region[Region];
-- facts whose REGIONID has no dim_region row fall under the blank row; blank sums are dropped.
SELECT d.Region, sum(f.curtailed_mwh) AS v
FROM fct_curtailment_region f
LEFT JOIN dim_region d ON d.Region = f.REGIONID
GROUP BY d.Region
HAVING sum(f.curtailed_mwh) IS NOT NULL
