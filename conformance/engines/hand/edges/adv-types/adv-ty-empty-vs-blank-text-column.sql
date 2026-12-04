-- = "" and = BLANK() match the empty and the blank name; == "" and ISBLANK tell them apart
SELECT
  sum(length(coalesce(Customer, ''))),
  NULLIF(count(*) FILTER (WHERE coalesce(Customer, '') = ''), 0),
  NULLIF(count(*) FILTER (WHERE Customer IS NULL), 0),
  NULLIF(count(*) FILTER (WHERE Customer = ''), 0),
  NULLIF(count(*) FILTER (WHERE coalesce(Customer, '') = ''), 0),
  NULLIF(count(*) FILTER (WHERE coalesce(Customer, '') = ''), 0)
FROM Customer
