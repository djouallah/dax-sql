-- note: a bridge total under an account filter, no group
SELECT AGG("Sales Amount") AS sales, AGG(Customers) AS customers FROM model WHERE Account.Account IN ('Account 01', 'Account 02')
