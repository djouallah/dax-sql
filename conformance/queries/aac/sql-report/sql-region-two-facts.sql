-- note: generation and demand, two facts, by region
SELECT dim_region.Region, AGG("Generation MWh") AS generation, AGG("Demand MWh") AS demand, AGG("Average price") AS price FROM model GROUP BY ALL
