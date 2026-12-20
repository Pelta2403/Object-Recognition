export type Screen = 'camera' | 'results' | 'history' | 'settings';

export type BoxColor = 'blue' | 'amber' | 'emerald' | 'violet';

export interface BoundingBox {
  left: number; // % 0-100
  top: number; // % 0-100
  width: number; // % 0-100
  height: number; // % 0-100
}

export interface DetectedObject {
  id: string;
  label: string;
  confidence: number; // 0-100
  category?: string;
  description?: string;
  color: BoxColor;
  box: BoundingBox;
  labelAlign?: 'left' | 'right';
}

export interface OpticSettings {
  showBoxLabels: boolean;
  showConfidence: boolean;
  minConfidence: number; // 0-100
}

export interface ScanResult {
  id?: string;
  imageUrl: string;
  imageAlt: string;
  objects: DetectedObject[];
  isSampleScene: boolean;
  error?: string;
}

export interface SavedScan {
  id: string;
  timestamp: number;
  title: string;
  thumbnailUrl: string;
  imageAlt: string;
  objects: DetectedObject[];
  isSampleScene: boolean;
}

export const DEFAULT_SETTINGS: OpticSettings = {
  showBoxLabels: true,
  showConfidence: true,
  minConfidence: 75,
};

export const CAFE_SCENE_URL =
  'https://lh3.googleusercontent.com/aida/ALJJyrAPldnej99pMctQbHqavLsQ1kVUDFHIHvmX67CIg5icd7KiBgeGoFsf6s2yMRGfTLYEMfT8zRtIrx_-CYUeTtiZYhYT3Z_Zb3J4fEvTiLYmIhGY8ZFPNwMMywCYLNGHAVqwUYSnIffp_2Lqt_-u6jUlV93lfDV125BCuFrEyfHe2j99Ofg_rXQvVjFt1G3B99_IOqgJboExuy38LUfPP8EmpO3mExXymvdfV8dlVUjct4hsuFZ0bjsVZfVe';

export const SAMPLE_DETECTIONS: DetectedObject[] = [
  {
    id: 'laptop',
    label: 'Laptop',
    confidence: 99.1,
    category: 'Electronics',
    description: 'Open silver laptop resting at the center of the cafe table.',
    color: 'blue',
    box: { left: 17, top: 13, width: 65, height: 44 },
    labelAlign: 'left',
  },
  {
    id: 'cup',
    label: 'Espresso Cup',
    confidence: 96.8,
    category: 'Drinkware',
    description: 'Small ceramic espresso cup placed beside the laptop.',
    color: 'amber',
    box: { left: 3, top: 44, width: 25, height: 17 },
    labelAlign: 'left',
  },
  {
    id: 'plant',
    label: 'Succulent',
    confidence: 94.3,
    category: 'Plant',
    description: 'Compact potted succulent sitting on the right side of the table.',
    color: 'emerald',
    box: { left: 72, top: 40, width: 25, height: 22 },
    labelAlign: 'right',
  },
  {
    id: 'glasses',
    label: 'Eyeglasses',
    confidence: 91.7,
    category: 'Accessory',
    description: 'Framed prescription glasses resting in the foreground.',
    color: 'violet',
    box: { left: 42, top: 61, width: 35, height: 19 },
    labelAlign: 'left',
  },
];

export const BOX_COLOR_CLASSES: Record<
  BoxColor,
  { border: string; bg: string; badge: string; dot: string }
> = {
  blue: {
    border: 'border-box-blue',
    bg: 'bg-box-blue/10',
    badge: 'bg-box-blue text-light-on-primary',
    dot: 'bg-box-blue',
  },
  amber: {
    border: 'border-box-amber',
    bg: 'bg-box-amber/10',
    badge: 'bg-box-amber text-light-on-surface',
    dot: 'bg-box-amber',
  },
  emerald: {
    border: 'border-box-emerald',
    bg: 'bg-box-emerald/10',
    badge: 'bg-box-emerald text-light-on-surface',
    dot: 'bg-box-emerald',
  },
  violet: {
    border: 'border-box-violet',
    bg: 'bg-box-violet/10',
    badge: 'bg-box-violet text-light-on-primary',
    dot: 'bg-box-violet',
  },
};
