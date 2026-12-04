-- text functions of a blank are blank; DAX TRIM also collapses inner runs of spaces
SELECT CustomerKey, upper(Customer), lower(City), length(Customer),
  length(regexp_replace(trim(Customer, ' '), ' +', ' ', 'g')), left(Customer, 1)
FROM Customer
ORDER BY CustomerKey
