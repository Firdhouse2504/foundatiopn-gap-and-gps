export type DeviceType = 'mobile' | 'tablet' | 'desktop';

export interface ClientDeviceInfo {
  deviceType: DeviceType;
  browser: string;
}

/**
 * Derive privacy-safe device type and browser label without collecting
 * raw user-agent strings, hardware fingerprints, or IP addresses.
 */
export function getClientDeviceInfo(): ClientDeviceInfo {
  if (typeof navigator === 'undefined') {
    return { deviceType: 'desktop', browser: 'Browser' };
  }

  const ua = navigator.userAgent || '';
  const uaLower = ua.toLowerCase();

  let deviceType: DeviceType = 'desktop';
  const isIpad =
    /ipad/.test(uaLower) ||
    (navigator.platform === 'MacIntel' && typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 1);
  const isAndroidTablet = /android/.test(uaLower) && !/mobile/.test(uaLower);
  const isTabletHint = /tablet|kindle|silk|playbook/.test(uaLower);

  if (isIpad || isAndroidTablet || isTabletHint) {
    deviceType = 'tablet';
  } else if (/mobi|iphone|ipod|android|blackberry|iemobile|opera mini/.test(uaLower)) {
    deviceType = 'mobile';
  } else if (typeof window !== 'undefined' && window.innerWidth > 0 && window.innerWidth <= 640) {
    deviceType = 'mobile';
  }

  let browserName = 'Browser';
  if (/edg\//i.test(ua)) browserName = 'Edge';
  else if (/opr\/|opera/i.test(ua)) browserName = 'Opera';
  else if (/samsungbrowser/i.test(ua)) browserName = 'Samsung Internet';
  else if (/firefox|fxios/i.test(ua)) browserName = 'Firefox';
  else if (/chrome|crios/i.test(ua) && !/edg\//i.test(ua)) browserName = 'Chrome';
  else if (/safari/i.test(ua) && !/chrome|crios/i.test(ua)) browserName = 'Safari';

  let osName = '';
  if (/iphone|ipod/i.test(ua)) osName = 'iOS';
  else if (isIpad) osName = 'iPadOS';
  else if (/android/i.test(ua)) osName = 'Android';
  else if (/windows/i.test(ua)) osName = 'Windows';
  else if (/mac os x|macintosh/i.test(ua)) osName = 'macOS';
  else if (/cros/i.test(ua)) osName = 'ChromeOS';
  else if (/linux/i.test(ua)) osName = 'Linux';

  const browser = (osName ? `${browserName} on ${osName}` : browserName).slice(0, 80);
  return { deviceType, browser };
}
