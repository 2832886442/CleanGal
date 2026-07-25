import { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';

let cachedVersion: string | null = null;

export default function useAppVersion(): string {
  const [version, setVersion] = useState<string>(cachedVersion ?? '');
  useEffect(() => {
    if (cachedVersion) return;
    invoke<string>('get_app_version')
      .then((v) => { cachedVersion = v; setVersion(v); })
      .catch(() => { cachedVersion = '未知'; setVersion('未知'); });
  }, []);
  return version;
}