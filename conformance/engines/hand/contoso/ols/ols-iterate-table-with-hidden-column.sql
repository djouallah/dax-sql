-- Red products counted, and the category keys of every product summed (Price hidden, unused).
SELECT (SELECT count(*) FROM Product WHERE Color = 'Red') AS n,
       (SELECT sum(CategoryKey) FROM Product) AS x
