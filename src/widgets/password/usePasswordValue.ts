import { useEffect } from 'react';
import { renew, usePassword, type PasswordConfig } from './data';

/** 首次显示和选项变化时生成新密码 */
export function usePasswordValue(config: PasswordConfig, enabled = true) {
  const { value, key } = usePassword();
  const stale = enabled && key !== JSON.stringify(config);
  useEffect(() => {
    if (stale) renew(config);
  }, [stale, config]);
  return value;
}
