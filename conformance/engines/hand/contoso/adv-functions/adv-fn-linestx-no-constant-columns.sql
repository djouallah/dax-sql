-- Through the origin: uncentered normal equations over Qty and ProductKey; with no constant there is no Intercept nor StandardErrorIntercept column.
WITH s AS (SELECT Amount::DOUBLE y, Qty::DOUBLE a, ProductKey::DOUBLE b FROM Sales),
c AS (SELECT sum(a*a) s11, sum(a*b) s12, sum(b*b) s22, sum(a*y) s1y, sum(b*y) s2y, sum(y*y) syy, count(*) n FROM s),
k AS (SELECT *, s11*s22 - s12*s12 det FROM c),
b AS (SELECT *, (s22*s1y - s12*s2y)/det b1, (s11*s2y - s12*s1y)/det b2 FROM k),
r AS (SELECT sum(power(s.y - (b.b1*s.a + b.b2*s.b), 2)) sse FROM s, b),
f AS (SELECT b.*, sse, n - 2 df, syy - sse ssr FROM b, r)
SELECT b1, b2, sqrt(sse/df * s22/det), sqrt(sse/df * s11/det), ssr/syy, sqrt(sse/df), (ssr/2)/(sse/df), df, ssr, sse FROM f
