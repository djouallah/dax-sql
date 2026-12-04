SELECT r.Region, c.Country, 'generate' AS kind
FROM Region r JOIN Country c ON c.RegionKey = r.RegionKey
UNION ALL
SELECT r.Region, c.Country, 'generateall'
FROM Region r LEFT JOIN Country c ON c.RegionKey = r.RegionKey
ORDER BY kind, Region NULLS FIRST, Country NULLS FIRST
