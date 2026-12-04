import { createContext, useContext, type ReactNode } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import type { Permission, Role } from '@ada/shared';
import { api } from './api.js';
import { useNotice } from './ui.js';

export interface Me {
  user: { id: string; name: string; email: string; role: Role; employeeCode: string | null };
  role: Role;
  permissions: Permission[];
}

const SessionContext = createContext<Me | null>(null);

export const SessionProvider = ({ me, children }: { me: Me; children: ReactNode }) => (
  <SessionContext.Provider value={me}>{children}</SessionContext.Provider>
);

export const useSession = () => {
  const me = useContext(SessionContext);
  if (!me) throw new Error('useSession outside SessionProvider');
  return { ...me, can: (p: Permission) => me.permissions.includes(p) };
};

/**
 * A casework action against one application: POST, then refresh the lists and
 * the open record, and report the outcome in plain words.
 */
export const useCaseAction = (applicationId: string | undefined) => {
  const queryClient = useQueryClient();
  const notice = useNotice();
  return useMutation({
    mutationFn: ({ path, body }: { path: string; body?: unknown; success: string }) =>
      api<Record<string, unknown>>(`/api/staff/casework/applications/${applicationId}/${path}`, {
        method: 'POST',
        body: JSON.stringify(body ?? {}),
      }),
    onSuccess: (_data, variables) => {
      notice('success', variables.success);
      queryClient.invalidateQueries({ queryKey: ['applications'] });
      queryClient.invalidateQueries({ queryKey: ['application', applicationId] });
      queryClient.invalidateQueries({ queryKey: ['seatLedger'] });
    },
    onError: (error: Error) => notice('error', error.message),
  });
};

export const useSignOut = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api('/api/staff/auth/logout', { method: 'POST' }),
    onSettled: () => {
      queryClient.clear();
      navigate('/login', { replace: true });
    },
  });
};
