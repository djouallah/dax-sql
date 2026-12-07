-- note: many-to-many total, no group, under a city filter
SELECT AGG("Target Total") AS target, AGG("Sales Amount") AS sales FROM model WHERE Customer.City IN ('Paris', 'Berlin')
