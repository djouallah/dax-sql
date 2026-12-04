-- many-to-many totals: Target rows reached through Product's brands (Ghost reaches no product)
WITH p AS (SELECT ProductKey, Brand, Color FROM Product UNION ALL SELECT NULL, NULL, NULL),
pb AS (SELECT DISTINCT Brand FROM p)
SELECT
  (SELECT SUM(Target) FROM Target),
  (SELECT SUM(x) FROM (SELECT (SELECT SUM(Target) FROM Target t WHERE t.Brand IS NOT DISTINCT FROM pb.Brand) AS x FROM pb)),
  (SELECT SUM(Target) FROM Target WHERE Brand = 'Ghost'),
  (SELECT SUM(Target) FROM Target WHERE Brand IS NULL),
  (SELECT SUM(Target) FROM Target t WHERE t.Brand IN (SELECT Brand FROM p WHERE Color = 'Black')),
  (SELECT SUM(Target) FROM Target t WHERE t.Brand IS NULL AND EXISTS (SELECT 1 FROM p WHERE p.Brand IS NULL)),
  (SELECT SUM(Target) FROM Target)
