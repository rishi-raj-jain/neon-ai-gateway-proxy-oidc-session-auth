import { requestLog } from './policies/request-log';
import { tokenAuth } from './policies/token-auth';
import type { Policy } from './types';

// before() and after() run in this order, and each forward() wraps the ones after it.
export const policies: Policy[] = [requestLog, tokenAuth];
