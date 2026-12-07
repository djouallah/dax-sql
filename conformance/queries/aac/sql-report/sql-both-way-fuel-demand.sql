-- note: both-way unit-region relationship: regional demand by the fuels of its units
SELECT dim_duid.FuelSourceDescriptor, AGG("Demand MWh") AS demand, AGG("Generation MWh") AS generation FROM model GROUP BY ALL
