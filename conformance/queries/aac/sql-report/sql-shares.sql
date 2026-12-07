-- note: renewable and generation shares by region and renewable flag
SELECT dim_region.Region, dim_duid.Renewable, AGG("Generation share") AS generation_share, AGG("Renewable share") AS renewable_share FROM model GROUP BY ALL
