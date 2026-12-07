-- note: sales by employee title and gender, ordered
SELECT Employee.Title, Customer.Gender, AGG("Sales Amount") AS sales, AGG(Orders) AS orders FROM model GROUP BY ALL ORDER BY Employee.Title, Customer.Gender
