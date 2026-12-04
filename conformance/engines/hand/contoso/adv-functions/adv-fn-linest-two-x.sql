-- Least squares of Amount over Qty and ProductKey with a constant: centered normal equations, solved 2x2.
WITH s AS (SELECT Amount::DOUBLE y, Qty::DOUBLE a, ProductKey::DOUBLE b FROM Sales),
m AS (SELECT avg(y) my, avg(a) ma, avg(b) mb, count(*) n FROM s),
c AS (SELECT sum((a-ma)*(a-ma)) s11, sum((a-ma)*(b-mb)) s12, sum((b-mb)*(b-mb)) s22,
             sum((a-ma)*(y-my)) s1y, sum((b-mb)*(y-my)) s2y, any_value(my) my, any_value(ma) ma, any_value(mb) mb, any_value(n) n FROM s, m),
k AS (SELECT *, s11*s22 - s12*s12 det FROM c),
b AS (SELECT *, (s22*s1y - s12*s2y)/det b1, (s11*s2y - s12*s1y)/det b2 FROM k),
r AS (SELECT sum(power(s.y - (b.my + b.b1*(s.a-b.ma) + b.b2*(s.b-b.mb)), 2)) sse FROM s, b)
SELECT b1, b2, my - b1*ma - b2*mb, sqrt(sse/(n-3) * s22/det) FROM b, r
