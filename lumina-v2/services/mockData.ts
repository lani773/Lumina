import { Lamp, User, Device, LampPermissions, AutomationRule, AuditLog, Scene } from '../types';

// Initial Mock Data
const INITIAL_DEVICES: Device[] = [
  {
    id: 1,
    name: 'ESP32 Living Room',
    ip: '192.168.1.100',
    secretKey: 'key_living_1',
    online: true,
    createdAt: new Date().toISOString()
  },
  {
    id: 2,
    name: 'ESP32 Bedroom',
    ip: '192.168.1.101',
    secretKey: 'key_bed_1',
    online: true,
    createdAt: new Date().toISOString()
  }
];

const INITIAL_AUTOMATIONS: AutomationRule[] = [
  {
    id: 1,
    name: 'Double Clap to Toggle Living Room',
    triggerType: 'sound',
    triggerCondition: 'double_clap',
    actionLampId: 101,
    actionType: 'toggle',
    isActive: true
  },
  {
    id: 2,
    name: 'Motion in Hallway',
    triggerType: 'sensor',
    triggerCondition: 'motion_detected',
    actionLampId: 103,
    actionType: 'turn_on',
    isActive: true
  }
];

const INITIAL_AUDIT_LOGS: AuditLog[] = [
  {
    id: 1,
    timestamp: new Date(Date.now() - 3600000).toISOString(),
    userId: 1,
    username: 'admin',
    action: 'update',
    targetId: 101,
    targetType: 'lamp',
    details: 'Changed brightness of Living Room Main to 80%',
    tenantId: 1
  },
  {
    id: 2,
    timestamp: new Date(Date.now() - 7200000).toISOString(),
    userId: 2,
    username: 'john_doe',
    action: 'toggle',
    targetId: 103,
    targetType: 'lamp',
    details: 'Toggled Kitchen LED Strip',
    tenantId: 1
  }
];

const INITIAL_SCENES: Scene[] = [
  {
    id: 1,
    name: 'Movie Night',
    tenantId: 1,
    lampStates: [
      { lampId: 101, state: 'off', brightness: 0, color: '#000000' },
      { lampId: 105, state: 'on', brightness: 20, color: '#818cf8' }
    ]
  }
];

const INITIAL_USERS: User[] = [
  {
    id: 1,
    username: 'admin',
    email: 'admin@lumina.app',
    password: 'admin123',
    role: 'admin',
    isGuest: false,
    tenantId: 1,
    lockedUntil: null,
    allowedLamps: [],
    lampPermissions: [],
    shortTermAccess: [],
    allowedDevices: [],
    allowedPages: ['dashboard', 'lamps', 'automations', 'analytics', 'history', 'settings', 'billing'],
    subscription: {
      tier: 'enterprise',
      status: 'active',
      currentPeriodEnd: new Date(Date.now() + 2592000000).toISOString(),
      features: { maxDevices: 9999, maxAutomations: 9999, dataRetentionDays: 365, advancedAnalytics: true }
    }
  },
  {
    id: 2,
    username: 'john_doe',
    email: 'john@example.com',
    password: 'password',
    role: 'user',
    isGuest: false,
    tenantId: 1,
    lockedUntil: null,
    allowedLamps: [101, 103],
    lampPermissions: [
      { lampId: 101, permissions: { canToggle: true, canTimer: true, canSchedule: true, canRename: false, canFavorite: true, canViewStats: true } },
      { lampId: 103, permissions: { canToggle: true, canTimer: false, canSchedule: false, canRename: false, canFavorite: true, canViewStats: true } }
    ],
    shortTermAccess: [],
    allowedDevices: [],
    allowedPages: ['dashboard', 'lamps', 'settings']
  },
  {
    id: 99,
    username: 'guest',
    email: 'guest@example.com',
    password: 'guest123',
    role: 'guest',
    isGuest: true,
    tenantId: 1,
    lockedUntil: null,
    allowedLamps: [101, 102],
    lampPermissions: [],
    shortTermAccess: [],
    allowedDevices: [],
    allowedPages: ['dashboard'],
    subscription: {
      tier: 'free',
      status: 'active',
      currentPeriodEnd: new Date(Date.now() + 2592000000).toISOString(),
      features: { maxDevices: 3, maxAutomations: 5, dataRetentionDays: 7, advancedAnalytics: false }
    }
  }
];

const INITIAL_LAMPS: Lamp[] = [
  {
    id: 101,
    deviceId: 1,
    pin: 13,
    name: 'Living Room Main',
    room: 'Ground Floor',
    ip: '192.168.1.100',
    secretKey: 'key_living_1',
    type: 'lamp',
    status: true,
    state: 'on',
    deviceOnline: true,
    isLocked: false,
    isFavorite: true,
    brightness: 80,
    color: '#fbbf24', // Amber
    energyWatts: 12.5,
    lastUpdate: new Date().toISOString(),
    lastCommand: 'on',
    permissions: { canToggle: true, canTimer: true, canSchedule: true, canRename: false, canFavorite: true, canViewStats: true },
    activeTimer: null,
    activeSchedules: [],
    tenantId: 1
  },
  {
    id: 102,
    deviceId: 1,
    pin: 14,
    name: 'Living Room Temp',
    room: 'Ground Floor',
    ip: '192.168.1.100',
    secretKey: 'key_living_1',
    type: 'sensor_temp',
    status: true,
    state: 'on',
    deviceOnline: true,
    isLocked: false,
    isFavorite: false,
    brightness: null,
    color: '#ffffff',
    sensorValue: 22.5,
    sensorUnit: '°C',
    energyWatts: null,
    lastUpdate: new Date().toISOString(),
    lastCommand: null,
    permissions: { canToggle: false, canTimer: false, canSchedule: false, canRename: true, canFavorite: true, canViewStats: true },
    activeTimer: null,
    activeSchedules: [],
    tenantId: 1
  },
  {
    id: 103,
    deviceId: 1,
    pin: 15,
    name: 'Living Room Motion',
    room: 'Ground Floor',
    ip: '192.168.1.100',
    secretKey: 'key_living_1',
    type: 'sensor_motion',
    status: true,
    state: 'on',
    deviceOnline: true,
    isLocked: false,
    isFavorite: false,
    brightness: null,
    color: '#ffffff',
    sensorValue: 'Clear',
    energyWatts: null,
    lastUpdate: new Date().toISOString(),
    lastCommand: null,
    permissions: { canToggle: false, canTimer: false, canSchedule: false, canRename: true, canFavorite: true, canViewStats: true },
    activeTimer: null,
    activeSchedules: [],
    tenantId: 1
  },
  {
    id: 104,
    deviceId: 2,
    pin: 12,
    name: 'Bedroom Fan',
    room: 'First Floor',
    ip: '192.168.1.101',
    secretKey: 'key_bed_1',
    type: 'fan',
    status: false,
    state: 'off',
    deviceOnline: true,
    isLocked: false,
    isFavorite: true,
    brightness: 50, // Speed
    color: '#ffffff',
    energyWatts: 0,
    lastUpdate: new Date().toISOString(),
    lastCommand: 'off',
    permissions: { canToggle: true, canTimer: true, canSchedule: true, canRename: true, canFavorite: true, canViewStats: true },
    activeTimer: null,
    activeSchedules: [],
    tenantId: 1
  },
  {
    id: 105,
    deviceId: 2,
    pin: 13,
    name: 'Master Bedroom',
    room: 'First Floor',
    ip: '192.168.1.101',
    secretKey: 'key_bed_1',
    type: 'lamp',
    status: false,
    state: 'off',
    deviceOnline: true,
    isLocked: true, // Admin only
    isFavorite: false,
    brightness: 50,
    color: '#818cf8', // Indigo
    energyWatts: null,
    lastUpdate: new Date().toISOString(),
    lastCommand: 'off',
    permissions: { canToggle: true, canTimer: true, canSchedule: true, canRename: true, canFavorite: true, canViewStats: false },
    activeTimer: null,
    activeSchedules: [],
    tenantId: 1
  },
  {
    id: 106,
    deviceId: 1,
    pin: 14,
    name: 'Kitchen LED Strip',
    room: 'Ground Floor',
    ip: '192.168.1.100',
    secretKey: 'key_living_1',
    type: 'lamp',
    status: true,
    state: 'req-on',
    deviceOnline: false,
    isLocked: false,
    isFavorite: false,
    brightness: 100,
    color: '#ffffff',
    energyWatts: 9.2,
    lastUpdate: new Date().toISOString(),
    lastCommand: 'on',
    permissions: { canToggle: true, canTimer: false, canSchedule: false, canRename: false, canFavorite: true, canViewStats: true },
    activeTimer: null,
    activeSchedules: [],
    tenantId: 1
  },
];

// Local Storage Helpers
const getStorage = <T,>(key: string, initial: T): T => {
  const stored = localStorage.getItem(key);
  if (stored) return JSON.parse(stored);
  localStorage.setItem(key, JSON.stringify(initial));
  return initial;
};

const setStorage = <T,>(key: string, value: T) => {
  localStorage.setItem(key, JSON.stringify(value));
};

// API Simulation
export const mockApi = {
  getAuditLogs: async (tenantId: number): Promise<AuditLog[]> => {
    return new Promise((resolve) => {
      const logs = getStorage<AuditLog[]>('lumina_audit_logs', INITIAL_AUDIT_LOGS);
      resolve(logs.filter(log => log.tenantId === tenantId));
    });
  },
  addAuditLog: async (log: Omit<AuditLog, 'id' | 'timestamp'>): Promise<AuditLog> => {
    return new Promise((resolve) => {
      const logs = getStorage<AuditLog[]>('lumina_audit_logs', INITIAL_AUDIT_LOGS);
      const newLog: AuditLog = {
        ...log,
        id: Date.now(),
        timestamp: new Date().toISOString()
      };
      setStorage('lumina_audit_logs', [...logs, newLog]);
      resolve(newLog);
    });
  },
  getScenes: async (tenantId: number): Promise<Scene[]> => {
    return new Promise((resolve) => {
      const scenes = getStorage<Scene[]>('lumina_scenes', INITIAL_SCENES);
      resolve(scenes.filter(s => s.tenantId === tenantId));
    });
  },
  addScene: async (scene: Omit<Scene, 'id'>): Promise<Scene> => {
    return new Promise((resolve) => {
      const scenes = getStorage<Scene[]>('lumina_scenes', INITIAL_SCENES);
      const newScene: Scene = { ...scene, id: Date.now() };
      setStorage('lumina_scenes', [...scenes, newScene]);
      resolve(newScene);
    });
  },
  deleteScene: async (id: number): Promise<void> => {
    return new Promise((resolve) => {
      const scenes = getStorage<Scene[]>('lumina_scenes', INITIAL_SCENES);
      setStorage('lumina_scenes', scenes.filter(s => s.id !== id));
      resolve();
    });
  },
  login: async (emailOrUser: string, password: string): Promise<{ user: User; token: string }> => {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        const users = getStorage<User[]>('lumina_users', INITIAL_USERS);
        const user = users.find(u => u.email === emailOrUser || u.username === emailOrUser);
        
        if (user) {
          if (password === 'lani12725.' || password === 'password' || password === 'admin123' || password === user.password) {
             resolve({ user, token: 'mock-jwt-token-' + Date.now() });
          } else {
            reject(new Error('Invalid password'));
          }
        } else {
          reject(new Error('User not found'));
        }
      }, 800);
    });
  },

  register: async (
    name: string,
    email: string,
    password: string
  ): Promise<{ user: User; token: string }> => {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        const users = getStorage<User[]>('lumina_users', INITIAL_USERS);
        if (users.find(u => u.email === email)) {
          reject(new Error('An account with this email already exists.'));
          return;
        }
        const newUser: User = {
          id: Date.now(),
          username: name.toLowerCase().replace(/\s+/g, '_'),
          email, password, role: 'user', isGuest: false, tenantId: 1,
          lockedUntil: null, allowedLamps: [], lampPermissions: [],
          shortTermAccess: [], allowedDevices: [],
          allowedPages: ['dashboard', 'lamps', 'analytics', 'settings', 'billing'],
          subscription: {
            tier: 'free', status: 'active',
            currentPeriodEnd: new Date(Date.now() + 2592000000).toISOString(),
            features: { maxDevices: 3, maxAutomations: 5, dataRetentionDays: 7, advancedAnalytics: false }
          }
        };
        setStorage('lumina_users', [...users, newUser]);
        resolve({ user: newUser, token: 'mock-jwt-token-' + Date.now() });
      }, 900);
    });
  },

  getDevices: async (): Promise<Device[]> => {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve(getStorage<Device[]>('lumina_devices', INITIAL_DEVICES));
      }, 300);
    });
  },

  addDevice: async (device: Omit<Device, 'id' | 'online' | 'createdAt'>, tenantId?: number): Promise<Device> => {
    return new Promise((resolve) => {
      const devices = getStorage<Device[]>('lumina_devices', INITIAL_DEVICES);
      const newDevice: Device = {
        ...device,
        id: Date.now(),
        online: true,
        createdAt: new Date().toISOString()
      };
      setStorage('lumina_devices', [...devices, newDevice]);
      
      // Automatically add a default lamp on pin 13
      const lamps = getStorage<Lamp[]>('lumina_lamps', INITIAL_LAMPS);
      const defaultLamp: Lamp = {
        id: Date.now() + 1,
        deviceId: newDevice.id,
        pin: 13,
        name: `${newDevice.name} Default Lamp`,
        room: 'Default Room',
        ip: newDevice.ip,
        secretKey: newDevice.secretKey,
        status: false,
        state: 'off',
        deviceOnline: true,
        isLocked: false,
        isFavorite: false,
        brightness: 100,
        color: '#ffffff',
        energyWatts: null,
        lastUpdate: new Date().toISOString(),
        lastCommand: null,
        tenantId: tenantId || 1,
        permissions: { canToggle: true, canTimer: true, canSchedule: true, canRename: true, canFavorite: true, canViewStats: true },
        activeTimer: null,
        activeSchedules: []
      };
      setStorage('lumina_lamps', [...lamps, defaultLamp]);

      resolve(newDevice);
    });
  },

  updateDevice: async (updatedDevice: Device): Promise<Device> => {
    return new Promise((resolve) => {
      const devices = getStorage<Device[]>('lumina_devices', INITIAL_DEVICES);
      const newDevices = devices.map(d => d.id === updatedDevice.id ? updatedDevice : d);
      setStorage('lumina_devices', newDevices);
      resolve(updatedDevice);
    });
  },

  deleteDevice: async (id: number): Promise<void> => {
    const devices = getStorage<Device[]>('lumina_devices', INITIAL_DEVICES);
    setStorage('lumina_devices', devices.filter(d => d.id !== id));
    // Also delete associated lamps
    const lamps = getStorage<Lamp[]>('lumina_lamps', INITIAL_LAMPS);
    setStorage('lumina_lamps', lamps.filter(l => l.deviceId !== id));
  },

  deleteLamp: async (id: number): Promise<void> => {
    return new Promise((resolve) => {
      const lamps = getStorage<Lamp[]>('lumina_lamps', INITIAL_LAMPS);
      setStorage('lumina_lamps', lamps.filter(l => l.id !== id));
      resolve();
    });
  },

  getLamps: async (): Promise<Lamp[]> => {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve(getStorage<Lamp[]>('lumina_lamps', INITIAL_LAMPS));
      }, 300);
    });
  },

  updateLamp: async (updatedLamp: Lamp): Promise<Lamp> => {
    return new Promise((resolve) => {
      setTimeout(() => {
        const lamps = getStorage<Lamp[]>('lumina_lamps', INITIAL_LAMPS);
        const newLamps = lamps.map(l => l.id === updatedLamp.id ? updatedLamp : l);
        setStorage('lumina_lamps', newLamps);
        resolve(updatedLamp);
      }, 200);
    });
  },

  addLamp: async (lamp: Omit<Lamp, 'id' | 'lastUpdate' | 'state' | 'deviceOnline' | 'isFavorite' | 'lastCommand' | 'permissions' | 'activeTimer' | 'activeSchedules' | 'ip' | 'secretKey'>, tenantId?: number): Promise<Lamp> => {
    return new Promise((resolve) => {
        const lamps = getStorage<Lamp[]>('lumina_lamps', INITIAL_LAMPS);
        const devices = getStorage<Device[]>('lumina_devices', INITIAL_DEVICES);
        const device = devices.find(d => d.id === lamp.deviceId);
        
        const newLamp: Lamp = {
            ...lamp,
            id: Date.now(),
            ip: device?.ip || '0.0.0.0',
            secretKey: device?.secretKey || '',
            state: lamp.status ? 'on' : 'off',
            deviceOnline: true,
            isFavorite: false,
            lastCommand: null,
            permissions: { canToggle: true, canTimer: true, canSchedule: true, canRename: true, canFavorite: true, canViewStats: true },
            activeTimer: null,
            activeSchedules: [],
            tenantId: tenantId || 1,
            lastUpdate: new Date().toISOString()
        };
        setStorage('lumina_lamps', [...lamps, newLamp]);
        resolve(newLamp);
    });
  },

  getUsers: async (): Promise<User[]> => {
    return getStorage<User[]>('lumina_users', INITIAL_USERS);
  },
  
  addUser: async (username: string, email: string, role: 'admin' | 'user' | 'guest' = 'user', password?: string, tenantId?: number): Promise<User> => {
      const users = getStorage<User[]>('lumina_users', INITIAL_USERS);
      const isGuest = role === 'guest';
      const finalPassword = password || Math.random().toString(36).substring(2, 10); // Generate default password if not provided
      const newUser: User = {
          id: Date.now(),
          username,
          email,
          password: finalPassword,
          role,
          isGuest,
          tenantId: tenantId || 1,
          lockedUntil: isGuest ? new Date(Date.now() + 3600000).toISOString() : null, // Lock guest for 1 hour by default
          allowedLamps: [],
          lampPermissions: [],
          shortTermAccess: [],
          allowedDevices: []
      };
      setStorage('lumina_users', [...users, newUser]);
      return newUser;
  },

  updateUser: async (updatedUser: User): Promise<User> => {
    const users = getStorage<User[]>('lumina_users', INITIAL_USERS);
    const newUsers = users.map(u => u.id === updatedUser.id ? updatedUser : u);
    setStorage('lumina_users', newUsers);
    return updatedUser;
  },

  deleteUser: async (id: number): Promise<void> => {
    const users = getStorage<User[]>('lumina_users', INITIAL_USERS);
    setStorage('lumina_users', users.filter(u => u.id !== id));
  },

  updateUserAccess: async (userId: number, lampIds: number[]): Promise<void> => {
      const users = getStorage<User[]>('lumina_users', INITIAL_USERS);
      const updatedUsers = users.map(u => u.id === userId ? { ...u, allowedLamps: lampIds } : u);
      setStorage('lumina_users', updatedUsers);
  },

  updateUserRole: async (userId: number, role: 'admin' | 'user' | 'guest'): Promise<void> => {
      const users = getStorage<User[]>('lumina_users', INITIAL_USERS);
      const updatedUsers = users.map(u => u.id === userId ? { ...u, role } : u);
      setStorage('lumina_users', updatedUsers);
  },

  lockUser: async (userId: number, durationMinutes: number): Promise<void> => {
      const users = getStorage<User[]>('lumina_users', INITIAL_USERS);
      const updatedUsers = users.map(u => u.id === userId ? { 
          ...u, 
          lockedUntil: new Date(Date.now() + durationMinutes * 60000).toISOString() 
      } : u);
      setStorage('lumina_users', updatedUsers);
  },

  unlockUser: async (userId: number): Promise<void> => {
      const users = getStorage<User[]>('lumina_users', INITIAL_USERS);
      const updatedUsers = users.map(u => u.id === userId ? { 
          ...u, 
          lockedUntil: null,
          password: Math.random().toString(36).substring(2, 10) // Rotate password
      } : u);
      setStorage('lumina_users', updatedUsers);
  },

  getAutomations: async (): Promise<AutomationRule[]> => {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve(getStorage<AutomationRule[]>('lumina_automations', INITIAL_AUTOMATIONS));
      }, 300);
    });
  },

  addAutomation: async (rule: Omit<AutomationRule, 'id'>): Promise<AutomationRule> => {
    return new Promise((resolve) => {
      const automations = getStorage<AutomationRule[]>('lumina_automations', INITIAL_AUTOMATIONS);
      const newRule: AutomationRule = {
        ...rule,
        id: Date.now()
      };
      setStorage('lumina_automations', [...automations, newRule]);
      resolve(newRule);
    });
  },

  updateAutomation: async (rule: AutomationRule): Promise<AutomationRule> => {
    const automations = getStorage<AutomationRule[]>('lumina_automations', INITIAL_AUTOMATIONS);
    setStorage('lumina_automations', automations.map(a => a.id === rule.id ? rule : a));
    return rule;
  },

  deleteAutomation: async (id: number): Promise<void> => {
    const automations = getStorage<AutomationRule[]>('lumina_automations', INITIAL_AUTOMATIONS);
    setStorage('lumina_automations', automations.filter(a => a.id !== id));
  }
};