-- note: interconnector flow by its regions
SELECT dim_interconnector.from_region, dim_interconnector.to_region, AGG("Flow MW") AS flow, AGG("Flow utilisation") AS utilisation FROM model GROUP BY ALL
