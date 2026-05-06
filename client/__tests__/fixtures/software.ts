import type { Software } from '@/lib/types';

export const softwareOne: Software = {
  id: 1,
  name: 'AppOne',
  description: 'Main application',
  version: '1.0.0',
  platform: 'web',
  created_at: '2026-01-01T00:00:00Z',
};

export const softwareTwo: Software = {
  id: 2,
  name: 'Dashboard',
  description: 'Analytics dashboard',
  version: '2.1.0',
  platform: 'web',
  created_at: '2026-01-15T00:00:00Z',
};

export const softwareThree: Software = {
  id: 3,
  name: 'NotifyService',
  description: 'Email notifications',
  version: '1.5.0',
  platform: 'backend',
  created_at: '2026-02-01T00:00:00Z',
};

export const software: Software[] = [softwareOne, softwareTwo, softwareThree];