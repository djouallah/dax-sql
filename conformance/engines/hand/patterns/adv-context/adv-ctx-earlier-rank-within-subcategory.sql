SELECT p.*,
  (SELECT count(*) FROM Product q WHERE q.SubcategoryKey = p.SubcategoryKey AND q."Unit Price" > p."Unit Price") + 1,
  (SELECT count(*) FROM Product q WHERE q.SubcategoryKey = p.SubcategoryKey AND q."Unit Price" > p."Unit Price") + 1
FROM Product p
ORDER BY p.ProductKey
