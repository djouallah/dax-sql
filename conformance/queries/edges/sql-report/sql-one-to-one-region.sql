-- note: a one-to-one profile with a snowflake dimension
SELECT Region.Region, StoreProfile.Manager, SUM(StoreVisit.Visitors) AS visitors, AGG(Lines) AS lines FROM model GROUP BY ALL
