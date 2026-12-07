-- note: subtotals of capacity and generation by region and fuel, no GROUPING asked
SELECT dim_duid.Region, dim_duid.FuelSourceDescriptor, AGG("Registered MW") AS capacity, AGG("Generation MWh") AS generation
FROM model GROUP BY ROLLUP(dim_duid.Region, dim_duid.FuelSourceDescriptor)
