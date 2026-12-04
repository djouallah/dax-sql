-- VALUES of Region[Region]: the regions and, Region being on the one side of a relationship
-- (Country), its blank row; blank sorts first
SELECT DISTINCT Region FROM (SELECT Region FROM Region UNION ALL SELECT NULL)
ORDER BY lower(Region) NULLS FIRST
