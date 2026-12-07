-- note: both-way: a fuel filter reaches the regions, and so the regional facts
SELECT dim_region.Region, AGG("Average price") AS price, AGG("Demand MWh") AS demand, AGG("Generation MWh") AS generation FROM model WHERE dim_duid.FuelSourceDescriptor = 'Wind' GROUP BY ALL
