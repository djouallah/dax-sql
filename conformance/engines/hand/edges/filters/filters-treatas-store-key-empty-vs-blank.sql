-- Store's blank row collects the sales and targets whose store key no store has (the unknown key,
-- the empty string and NULL). On Store[StoreKey] a filter reaches that blank row only through the
-- blank; on Sales[StoreKey] the values are the fact's own. IN compares strictly: "" is not the blank
WITH s AS (
  SELECT s.StoreKey, s.StoreKey IN (SELECT StoreKey FROM Store) AS known FROM Sales AS s
),
t AS (
  SELECT t.StoreKey, t.Target, t.StoreKey IN (SELECT StoreKey FROM Store) AS known FROM Target AS t
)
SELECT
  (SELECT NULLIF(COUNT(*), 0) FROM s WHERE known AND StoreKey = ''),
  (SELECT NULLIF(COUNT(*), 0) FROM s WHERE known IS NOT TRUE),
  (SELECT NULLIF(COUNT(*), 0) FROM s WHERE known AND StoreKey = 'XXX-99'),
  (SELECT NULLIF(COUNT(*), 0) FROM s WHERE StoreKey = ''),
  (SELECT NULLIF(COUNT(*), 0) FROM s WHERE StoreKey IS NULL),
  (SELECT NULLIF(COUNT(*), 0) FROM s WHERE StoreKey = 'XXX-99'),
  (SELECT NULLIF(COUNT(*), 0) FROM s WHERE known AND StoreKey = ''),
  (SELECT NULLIF(COUNT(*), 0) FROM s WHERE StoreKey = ''),
  (SELECT SUM(Target) FROM t WHERE known AND StoreKey = 'ZZZ-00'),
  (SELECT SUM(Target) FROM t WHERE known IS NOT TRUE)
