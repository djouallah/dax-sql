SELECT
  (SELECT Product FROM Product WHERE length(coalesce(Product, '')) > 0 ORDER BY Product COLLATE en_us LIMIT 1),
  (SELECT Product FROM Product WHERE Product IS NOT NULL ORDER BY Product COLLATE en_us DESC LIMIT 1),
  (SELECT City FROM Customer WHERE City IS NOT NULL ORDER BY City COLLATE en_us DESC LIMIT 1),
  (SELECT Brand FROM Product WHERE length(coalesce(Brand, '')) > 0 ORDER BY Brand COLLATE en_us LIMIT 1),
  (SELECT Brand FROM Product WHERE Brand IS NOT NULL ORDER BY Brand COLLATE en_us DESC LIMIT 1),
  (SELECT City FROM Customer WHERE length(coalesce(City, '')) > 0 ORDER BY City COLLATE en_us LIMIT 1),
  (SELECT Color FROM Product WHERE Color IS NOT NULL ORDER BY Color COLLATE en_us DESC LIMIT 1)
