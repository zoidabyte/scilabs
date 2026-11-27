export const isPermissionDenied = (err: unknown): boolean => {
  const e = err as { code?: unknown; message?: unknown } | null;
  const text = `${typeof e?.code === 'string' ? e.code : ''} ${typeof e?.message === 'string' ? e.message : ''}`;
  return text.toLowerCase().includes('permission');
};