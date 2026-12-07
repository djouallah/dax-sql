-- note: both-way totals under a technology filter, no group
SELECT AGG("Demand MWh") AS demand, AGG("Registered MW") AS capacity, AGG("Generation MWh") AS generation FROM model WHERE dim_duid.Renewable = TRUE
