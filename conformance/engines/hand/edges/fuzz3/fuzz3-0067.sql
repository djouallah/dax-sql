-- ADDCOLUMNS(CROSSJOIN(VALUES(Region[Region]), VALUES(Country[Country])), AVERAGE(Target[Target])):
-- no CALCULATE, so no context transition: every row the average of all Target rows. VALUES of
-- Region and Country each have their blank row (one side of a relationship).
WITH r AS (SELECT "Region" AS region FROM Region UNION SELECT NULL),
c AS (SELECT "Country" AS country FROM Country UNION SELECT NULL)
SELECT r.region, c.country, (SELECT round(avg("Target"), 4) FROM Target) AS m0  -- a decimal (currency) average: 4 places
FROM r CROSS JOIN c
