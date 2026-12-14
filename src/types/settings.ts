export const BRAND_NAME = 'Sheffed';

export const DEFAULT_SHEETS_WEBAPP_URL =
  'https://script.google.com/macros/s/AKfycbyPdAA7grSkdKuS0IESjHp-zSdh9iCLSp-x4l6HPRL-vHqaHwT34iEK3WdTsmw1JzlbyQ/exec';

export const LEGACY_BRAND_NAMES = [
  'Kondapur Fresh Fitness Salads',
  'Kondapur Fitness Salads',
];

export const LEGACY_UPI_VPAS = ['kondapursalad@upi'];

export interface StallLocation {
  id: string;
  name: string;
  area: string; // e.g. "Raghavendra Colony, Kondapur"
  addressNote?: string; // e.g. "Outside Cult.fit Gym Gate"
  whatsappNumber?: string; // stall specific, or defaults to businessWhatsapp
  isDefault?: boolean;
  openTime?: string; // e.g. "07:00"
  closeTime?: string; // e.g. "21:00"
  lat?: number;
  lng?: number;
}

export interface StallSettings {
  stallName: string;
  businessWhatsapp: string;
  upiVpa: string;
  sheetsWebAppUrl?: string;
  githubOwner: string;
  githubRepo: string;
  githubBranch: string;
  githubPat: string;
  lastSyncedAt?: string;
  scaleModeEnabled: boolean; // toggle exact gram digital scale input
  stalls?: StallLocation[];
}

export const DEFAULT_STALLS: StallLocation[] = [
  {
    id: 'stall-kondapur-cultfit',
    name: 'Cult.fit Counter - Kondapur',
    area: 'Raghavendra Colony, Kondapur',
    addressNote: 'Main entrance outside Cult.fit Gym',
    whatsappNumber: '919999999999',
    isDefault: true,
    openTime: '07:00',
    closeTime: '21:00',
    lat: 17.4699,
    lng: 78.3578,
  },
  {
    id: 'stall-kondapur-botanical',
    name: 'Botanical Garden Road Spot',
    area: 'Near SLN Terminus, Kondapur',
    addressNote: 'Opposite fitness studio walkway',
    whatsappNumber: '919999999999',
    isDefault: false,
    openTime: '07:00',
    closeTime: '21:00',
    lat: 17.4585,
    lng: 78.3643,
  },
];

export const DEFAULT_SETTINGS: StallSettings = {
  stallName: "",
  businessWhatsapp: "919999999999", // To be replaced in settings by partners
  upiVpa: "",
  sheetsWebAppUrl: DEFAULT_SHEETS_WEBAPP_URL,
  githubOwner: "",
  githubRepo: "",
  githubBranch: "main",
  githubPat: "",
  lastSyncedAt: undefined,
  scaleModeEnabled: true,
  stalls: DEFAULT_STALLS,
};
