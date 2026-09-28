import { USER_MODULES } from '../../lib/userModules';
const user = { id: 'sample', username: 'review', employeeName: 'Review', orgId: 'SAMPLE', role: 'SYS_ADMIN', modules: [...USER_MODULES], isFirstLogin: false };
export const session = { user };
const value = { data: session, status: 'authenticated', update: async () => {} };
export const useSession = () => value;
export const signOut = async () => {};
