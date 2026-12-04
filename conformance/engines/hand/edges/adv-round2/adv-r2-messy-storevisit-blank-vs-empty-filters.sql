-- StoreVisit's key: = takes blank and the empty string as one; ==, ISBLANK, IN and TREATAS tell them
-- apart; Store's blank row takes the visits of every key no store has (blank, empty, unknown)
SELECT
  SUM(Visitors) FILTER (COALESCE(StoreKey, '') = ''),
  SUM(Visitors) FILTER (COALESCE(StoreKey, '') = ''),
  SUM(Visitors) FILTER (StoreKey = ''),
  SUM(Visitors) FILTER (StoreKey IS NULL),
  SUM(Visitors) FILTER (StoreKey IS NULL),
  SUM(Visitors) FILTER (StoreKey IS NULL),
  SUM(Visitors) FILTER (StoreKey IS NULL),
  SUM(Visitors) FILTER (StoreKey = ''),
  SUM(Visitors) FILTER (StoreKey IS NULL OR StoreKey NOT IN (SELECT StoreKey FROM Store))
FROM StoreVisit
