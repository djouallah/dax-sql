-- note: distinct customers and orders by year and city
SELECT 'Date'[Year], Customer.City, AGG(Customers) AS customers, AGG(Orders) AS orders, AGG("Products Sold") AS products FROM model GROUP BY ALL
