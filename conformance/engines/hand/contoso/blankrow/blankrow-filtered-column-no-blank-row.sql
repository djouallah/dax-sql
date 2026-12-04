-- Customer[City] <> "Berlin" filters ALL(Customer[City]), which has the blank row (Customer is on the
-- one side of Sales); blank <> "Berlin" holds, so the blank row stays with the other cities.
SELECT count(*) FROM (SELECT DISTINCT City FROM Customer UNION SELECT NULL) WHERE coalesce(City, '') <> 'Berlin'
