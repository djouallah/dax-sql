SELECT count(*) AS v FROM customers WHERE NOT (coalesce(customer_id, '') = 'C1')
