-- dim_region filters dim_duid, which filters fct_curtailment.
SELECT r.Region, sum(c.curtailed_mwh) FROM fct_curtailment c JOIN dim_duid u ON u.DUID = c.DUID
JOIN dim_region r ON r.Region = u.Region GROUP BY r.Region
