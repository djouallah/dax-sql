// The order of these relational rewrites is part of the pipeline.
import { simplifyNullGuards } from './rollup/simplify-null-guards.js';
import { deferFdJoins } from './rollup/defer-fd-joins.js';
import { pushDistinctFkBelowJoin } from './rollup/push-distinct-fk-below-join.js';
import { pushAdditiveAggBelowJoin } from './rollup/push-additive-agg-below-join.js';
import { optimizeFanoutDcount } from './rollup/optimize-fanout-dcount.js';
import { deferDimAttrsAndLift } from './rollup/defer-dim-attrs-and-lift.js';
import { stripIdentityDimJoin } from './rollup/strip-identity-dim-join.js';
import { mergeDistinctAndMinMax } from './rollup/merge-distinct-and-min-max.js';
import { coalesceFilteredDistincts } from './rollup/coalesce-filtered-distincts.js';
import { rollupFromFiner } from './rollup/rollup-from-finer.js';
import { rollupCoarserDistincts } from './rollup/rollup-coarser-distincts.js';
import { dedupUnderInequalityDcount } from './rollup/dedup-under-inequality-dcount.js';
import { splitInequalityDcount } from './rollup/split-inequality-dcount.js';
import { simplifyFunctionalRangeJoin } from './rollup/simplify-functional-range-join.js';
import { simplifyRelAlgebra } from './rollup/simplify-rel-algebra.js';
import { collapseSelfWindow } from './rollup/collapse-self-window.js';
import { collapseRollupUnion } from './rollup/collapse-rollup-union.js';
import { mergeFilteredCounts } from './rollup/merge-filtered-counts.js';
import { fuseSiblingJoins } from './rollup/fuse-sibling-joins.js';
import { collapseCumulativeWindow } from './rollup/collapse-cumulative-window.js';
import { canonicalizeLeftJoins } from './rollup/canonicalize-left-joins.js';

export function rollupSteps(model, tableRows = null) {
  const step = (rewrite, suffix = '') => [rewrite.name + suffix, root => rewrite(root, model)];
  return [
    step(simplifyNullGuards),
    step(deferFdJoins),
    step(dedupUnderInequalityDcount),
    step(stripIdentityDimJoin),
    step(mergeDistinctAndMinMax),
    step(coalesceFilteredDistincts),
    step(rollupFromFiner),
    ['pushAdditiveAggBelowJoin', r => pushAdditiveAggBelowJoin(r, model, tableRows)],
    step(pushDistinctFkBelowJoin),
    step(rollupCoarserDistincts),
    step(optimizeFanoutDcount),
    step(splitInequalityDcount),
    step(simplifyFunctionalRangeJoin),
    step(simplifyRelAlgebra),
    step(simplifyFunctionalRangeJoin, '2'),
    step(simplifyRelAlgebra, '2'),
    step(mergeFilteredCounts),
    step(deferDimAttrsAndLift),
    step(fuseSiblingJoins),
    step(canonicalizeLeftJoins),
    step(collapseCumulativeWindow),
    step(collapseSelfWindow),
    step(collapseRollupUnion),
  ];
}
