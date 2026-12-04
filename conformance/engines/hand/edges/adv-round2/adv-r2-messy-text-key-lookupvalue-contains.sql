-- text compares ignoring case, not spaces: lookups, CONTAINS and IN on Store's key and name
SELECT
  (SELECT Store FROM Store WHERE lower(StoreKey) = lower('par-01')),
  (SELECT Store FROM Store WHERE lower(StoreKey) = lower('PAR-01 ')),
  (SELECT Store FROM Store WHERE lower(StoreKey) = lower(' PAR-01')),
  (SELECT StoreKey FROM Store WHERE lower(Store) = lower('Sydney Harbour')),
  (SELECT StoreKey FROM Store WHERE lower(Store) = lower('sydney harbour ')),
  EXISTS (SELECT 1 FROM Store WHERE lower(StoreKey) = lower('syd-01 ')),
  EXISTS (SELECT 1 FROM Store WHERE lower(StoreKey) = lower('nyc-01'))
