WITH colors AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL)
SELECT
  (SELECT CASE WHEN count(DISTINCT coalesce(Color, '')) = 1 THEN min(Color) END FROM Product WHERE Name = 'Cap'),
  (SELECT count(*) <> 1 FROM colors),
  (SELECT CASE WHEN count(*) = 1 THEN min(Color) ELSE 'several' END FROM colors),
  (SELECT CASE WHEN count(DISTINCT coalesce(ManagerKey, -9e18::BIGINT)) = 1 THEN min(ManagerKey) ELSE -1 END FROM Staff WHERE StaffKey = 1)
