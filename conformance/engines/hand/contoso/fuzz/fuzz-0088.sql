-- The targets' total once per color (with the blank row); no single month, so m1 is blank.
SELECT ((SELECT count(DISTINCT Color) FROM Product) + 1) * (SELECT sum(Target) FROM CityTarget) AS m0,
       CAST(NULL AS DECIMAL(18, 4)) AS m1
