-- note: a dimension's own measure by another dimension that filters it
SELECT dim_region.State, AGG("Registered units") AS units, AGG("Registered MW") AS capacity FROM model GROUP BY ALL
