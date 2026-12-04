SELECT
  (SELECT NULLIF(count(*), 0) FROM Product WHERE lower(Product) = lower('Desk Fan')),
  (SELECT NULLIF(count(*), 0) FROM Product WHERE lower(Product) = lower('Desk Fan ')),
  (SELECT NULLIF(count(*), 0) FROM Product WHERE Product = 'Desk Fan'),
  (SELECT NULLIF(count(*), 0) FROM Product WHERE lower(Product) = lower('Spaced Lamp')),
  (SELECT NULLIF(count(*), 0) FROM Store WHERE lower(Store) = lower('Sydney Harbour')),
  (SELECT NULLIF(count(*), 0) FROM Product WHERE lower(Product) IN (lower('Desk Fan')))
