-- CONCATENATEX: over no rows a blank; a blank delimiter is ''; a blank value is an empty piece.
SELECT (SELECT string_agg("Name", '') FROM Product WHERE false) IS NULL,
       (SELECT string_agg("Name", coalesce(NULL::VARCHAR, '') ORDER BY "ProductKey") FROM Product),
       (SELECT string_agg(coalesce(CASE WHEN "Price" > 100 THEN "Name" END, ''), ',' ORDER BY "ProductKey") FROM Product),
       (SELECT string_agg(coalesce(NULL::VARCHAR, ''), ',' ORDER BY "ProductKey") FROM Product)
