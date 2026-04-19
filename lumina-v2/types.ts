export interface LampPermissions {
  canToggle: boolean;
  canTimer: boolean;
  canSchedule: boolean;
  canRename: boolean;
  canFavorite: boolean;
  canViewStats: boolean;
}

export interface ActiveTimer {
  id: number;
  lampId: number;
  action: 'on' | 'off';
  delayMinutes: number;
  expiresAt: string;
  status: 'active' | 'expired' | 'cancelled';
  createdAt: string;
}

export interface ActiveSchedule {
  id: number;
  lampId: number;
  name: string;
  type: 'daily' | 'weekly' | 'one-time' | 'custom';
  days: number[];
  startTime: string;
  endTime: string | null;
  action: 'on' | 'off';
  timezone: string;
  enabled: boolean;
  nextRun: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DeviceHealth {
  uptime: number;
  ramUsage: number;
  rssi: number;
  coreTemp: number;
}

export interface Device {
  id: number;
  name: string;
  ip: string;
  secretKey: string;
  online: boolean;
  createdAt: string;
  tenantId?: number;
  health?: DeviceHealth;
}

export type AccessoryType = 'lamp' | 'fan' | 'sensor_motion' | 'sensor_temp' | 'sensor_ldr' | 'sensor_sound' | 'sensor_proximity' | 'relay' | 'lcd' | 'servo' | 'sensor_ultrasonic';
export type UsageType = 'display' | 'analysis' | 'combined';

export interface Calibration {
  multiplier: number;
  offset: number;
  unit: string;
  mappedMin?: number;
  mappedMax?: number;
  filterType?: 'none' | 'moving_average' | 'kalman' | 'low_pass';
  filterWindow?: number;
  hysteresis?: number;
}

export interface LocalAutomation {
  id: string;
  condition: 'greater_than' | 'less_than' | 'equals' | 'not_equals';
  threshold: number;
  logicOperator?: 'AND' | 'OR' | 'NONE';
  secondaryCondition?: 'greater_than' | 'less_than' | 'equals' | 'not_equals';
  secondaryThreshold?: number;
  actionModuleId: number;
  actionValue: string | number;
}

export interface Lamp {
  id: number;
  deviceId: number;
  pin: number;
  name: string;
  room: string;
  type?: AccessoryType;
  ip: string;
  secretKey: string;
  status: boolean; // true = on, false = off
  sensorValue?: number | string;
  sensorUnit?: string;
  state: 'on' | 'off' | 'req-on' | 'req-off';
  deviceOnline: boolean;
  isLocked: boolean; // true = only admin can control
  isFavorite: boolean;
  brightness: number | null; // 0-100
  color: string; // Hex code
  energyWatts: number | null;
  lastUpdate: string;
  lastCommand: string | null;
  permissions: LampPermissions;
  activeTimer: ActiveTimer | null;
  activeSchedules: ActiveSchedule[];
  tenantId?: number;
  calibration?: Calibration;
  usage?: UsageType;
  localAutomations?: LocalAutomation[];
}

export interface ShortTermAccess {
  lampId: number;
  expiresAt: string;
}

export type SubscriptionTier = 'free' | 'pro' | 'enterprise';

export interface Subscription {
  tier: SubscriptionTier;
  status: 'active' | 'past_due' | 'canceled';
  currentPeriodEnd: string;
  features: {
    maxDevices: number;
    maxAutomations: number;
    dataRetentionDays: number;
    advancedAnalytics: boolean;
  };
}

export interface UserLampPermission {
  lampId: number;
  permissions: LampPermissions;
}

export interface AutomationRule {
  id: number;
  name: string;
  triggerType: 'sensor' | 'switch' | 'sound' | 'time' | 'logic';
  triggerCondition: string; // e.g., "double_clap", "motion_detected"
  actionLampId: number;
  actionType: 'turn_on' | 'turn_off' | 'toggle' | 'set_brightness' | 'set_color';
  actionValue?: string | number;
  isActive: boolean;
}

export interface User {
  id: number;
  username: string;
  email: string;
  password?: string; // Added password field
  role: 'admin' | 'user' | 'guest'; // Added guest role
  isGuest?: boolean; // Added isGuest flag
  lockedUntil?: string | null; // Added lockedUntil field
  allowedLamps: number[]; // Array of Lamp IDs
  lampPermissions?: UserLampPermission[]; // Specific permissions per lamp
  shortTermAccess?: ShortTermAccess[]; // Temporary access
  allowedDevices?: number[]; // Array of Device IDs for full microcontroller access
  allowedPages?: string[]; // Array of allowed page IDs (e.g., 'dashboard', 'analytics', 'automations')
  tenantId?: number;
  subscription?: Subscription;
}

export interface AuthState {
  isAuthenticated: boolean;
  user: User | null;
  token: string | null;
}

export interface GeminiVibeResponse {
  color: string;
  brightness: number;
  reason: string;
}

export interface AuditLog {
  id: number;
  timestamp: string;
  userId: number;
  username: string;
  action: string;
  targetId: number | null;
  targetType: 'lamp' | 'device' | 'user' | 'automation' | 'system';
  details: string;
  tenantId: number;
}

export interface Scene {
  id: number;
  name: string;
  tenantId: number;
  lampStates: {
    lampId: number;
    state: 'on' | 'off';
    brightness: number;
    color: string;
  }[];
}
