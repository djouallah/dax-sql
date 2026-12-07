-- note: one condition over both ends of a both-way relationship: a fuel or a state, on regional facts
SELECT dim_region.Region, AGG("Demand MWh") AS demand, AGG("Average price") AS price FROM model WHERE dim_duid.FuelSourceDescriptor = 'Wind' OR dim_region.State = 'Victoria' GROUP BY ALL
