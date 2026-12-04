SELECT unicode("Long Text") AS first, length("Long Text") AS len, right(upper("Long Text"), 11) AS upper_tail,
  length("Long Text") - length(replace("Long Text", 'ü', '')) AS umlauts
FROM "Edge" WHERE "Id" = 6
