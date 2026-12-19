import { useEffect, useState } from 'react';
import apiClient from '../api/client';

export function useUserMap(): Map<string, string> {
  const [userMap, setUserMap] = useState<Map<string, string>>(() => new Map());

  useEffect(() => {
    let active = true;
    apiClient
      .get('/users')
      .then((res) => {
        if (!active || !res.data?.success) return;
        const map = new Map<string, string>();
        for (const u of res.data.data || []) {
          if (!u?.name) continue;
          if (u._id) map.set(String(u._id), u.name);
          if (u.id !== undefined && u.id !== null) map.set(String(u.id), u.name);
          if (u.legacyId !== undefined && u.legacyId !== null) map.set(String(u.legacyId), u.name);
        }
        setUserMap(map);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return userMap;
}

export function resolveOwnerName(
  rawOwner: string | number | null | undefined,
  userMap: Map<string, string>
): string {
  if (rawOwner === undefined || rawOwner === null || rawOwner === '') return '-';
  const key = String(rawOwner);
  return userMap.get(key) || key;
}
