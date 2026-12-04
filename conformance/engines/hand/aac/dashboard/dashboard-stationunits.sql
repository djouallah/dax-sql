-- The plant's units, DUID not blank.
SELECT DISTINCT DUID FROM dim_duid
WHERE Plant = 'Hornsdale Power Reserve' AND DUID IS NOT NULL AND DUID <> ''
