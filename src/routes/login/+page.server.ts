import type { Actions } from './$types';
import { loginAction } from '../../lib/login.ts';

export const actions: Actions = { default: loginAction };
