-- Distributions from their formulas; the normal CDF by its series.
WITH n AS (SELECT range AS i FROM range(0, 80)),
     phi AS (SELECT 0.5 + exp(-1.96 * 1.96 / 2) / sqrt(2 * pi()) *
                    sum(exp((2 * i + 1) * ln(1.96) - (lgamma(2 * i + 2) - i * ln(2) - lgamma(i + 1)))) AS v FROM n),
     b AS (SELECT (3 - 2) / (5 - 2) AS x)
SELECT 1 / sqrt(2 * pi()), (SELECT v FROM phi), 1 * exp(-1 * 0), exp(-2) * pow(2, 0) / 1,
       (SELECT sum(exp(-2) * pow(2, k) / exp(lgamma(k + 1))) FROM range(0, CAST(round(2.9) AS BIGINT) + 1) r(k)),
       (SELECT sum(exp(lgamma(6) - lgamma(j + 1) - lgamma(6 - j)) * pow(x, j) * pow(1 - x, 5 - j)) FROM b, range(2, 6) r(j)),
       0.5 + (1 / pi()) * ((-1 / sqrt(3)) / (1 + 1 / 3) + atan(-1 / sqrt(3))),
       0.5 * exp(-0 / 2)
