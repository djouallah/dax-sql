WITH v1 AS (SELECT f.City AS fc, f.Target AS ft, o.City AS oc FROM CityTarget f LEFT JOIN Customer o ON coalesce(f.City, '') = coalesce(o.City, '')),
v2 AS (SELECT DISTINCT oc FROM v1)
SELECT v2.oc, (SELECT sum(c.Target) FROM CityTarget c WHERE EXISTS (SELECT 1 FROM v1 WHERE NOT (v1.fc IS NULL AND v1.ft IS NULL) AND v1.oc IS NOT DISTINCT FROM v2.oc AND v1.fc IS NOT DISTINCT FROM c.City AND v1.ft IS NOT DISTINCT FROM c.Target)) FROM v2
