// Mock for lucide-react icons
const React = require('react');

// Create a generic mock component for all icons
const createMockIcon = (name) => {
  const MockIcon = (props) => {
    return React.createElement('svg', {
      'data-testid': `${name}-icon`,
      className: props.className,
      ...props
    }, name);
  };
  MockIcon.displayName = name;
  return MockIcon;
};

// Export commonly used icons
module.exports = {
  CheckCircle2: createMockIcon('CheckCircle2'),
  Cloud: createMockIcon('Cloud'),
  CloudOff: createMockIcon('CloudOff'),
  Loader2: createMockIcon('Loader2'),
  Play: createMockIcon('Play'),
  Pause: createMockIcon('Pause'),
  RotateCcw: createMockIcon('RotateCcw'),
  RefreshCw: createMockIcon('RefreshCw'),
  Settings: createMockIcon('Settings'),
  User: createMockIcon('User'),
  LogOut: createMockIcon('LogOut'),
  Menu: createMockIcon('Menu'),
  X: createMockIcon('X'),
  ArrowLeft: createMockIcon('ArrowLeft'),
  ChevronDown: createMockIcon('ChevronDown'),
  ChevronUp: createMockIcon('ChevronUp'),
  ChevronLeft: createMockIcon('ChevronLeft'),
  ChevronRight: createMockIcon('ChevronRight'),
  Plus: createMockIcon('Plus'),
  Minus: createMockIcon('Minus'),
  Search: createMockIcon('Search'),
  Filter: createMockIcon('Filter'),
  Download: createMockIcon('Download'),
  Upload: createMockIcon('Upload'),
  Edit: createMockIcon('Edit'),
  Trash: createMockIcon('Trash'),
  Trash2: createMockIcon('Trash2'),
  Save: createMockIcon('Save'),
  Copy: createMockIcon('Copy'),
  Check: createMockIcon('Check'),
  AlertCircle: createMockIcon('AlertCircle'),
  AlertTriangle: createMockIcon('AlertTriangle'),
  Info: createMockIcon('Info'),
  HelpCircle: createMockIcon('HelpCircle'),
  Eye: createMockIcon('Eye'),
  EyeOff: createMockIcon('EyeOff'),
  Lock: createMockIcon('Lock'),
  Unlock: createMockIcon('Unlock'),
  Mail: createMockIcon('Mail'),
  Phone: createMockIcon('Phone'),
  Calendar: createMockIcon('Calendar'),
  Clock: createMockIcon('Clock'),
  MapPin: createMockIcon('MapPin'),
  Globe: createMockIcon('Globe'),
  Home: createMockIcon('Home'),
  Star: createMockIcon('Star'),
  Heart: createMockIcon('Heart'),
  Bookmark: createMockIcon('Bookmark'),
  Share: createMockIcon('Share'),
  MessageCircle: createMockIcon('MessageCircle'),
  Bell: createMockIcon('Bell'),
  BellOff: createMockIcon('BellOff'),
  Volume2: createMockIcon('Volume2'),
  VolumeX: createMockIcon('VolumeX'),
  Wifi: createMockIcon('Wifi'),
  WifiOff: createMockIcon('WifiOff'),
  Battery: createMockIcon('Battery'),
  Zap: createMockIcon('Zap'),
  Sun: createMockIcon('Sun'),
  Moon: createMockIcon('Moon'),
  Monitor: createMockIcon('Monitor'),
  Smartphone: createMockIcon('Smartphone'),
  Tablet: createMockIcon('Tablet'),
  Laptop: createMockIcon('Laptop'),
  Camera: createMockIcon('Camera'),
  Image: createMockIcon('Image'),
  File: createMockIcon('File'),
  Folder: createMockIcon('Folder'),
  Archive: createMockIcon('Archive'),
  Database: createMockIcon('Database'),
  Users: createMockIcon('Users'),
  BookOpen: createMockIcon('BookOpen'),
  BarChart3: createMockIcon('BarChart3'),
  Network: createMockIcon('Network'),
  KeyRound: createMockIcon('KeyRound'),
  ShieldCheck: createMockIcon('ShieldCheck'),
  BellOff: createMockIcon('BellOff'),
  Palette: createMockIcon('Palette'),
  Server: createMockIcon('Server'),
  Code: createMockIcon('Code'),
  Terminal: createMockIcon('Terminal'),
  GitBranch: createMockIcon('GitBranch'),
  Github: createMockIcon('Github'),
  Twitter: createMockIcon('Twitter'),
  Facebook: createMockIcon('Facebook'),
  Instagram: createMockIcon('Instagram'),
  Linkedin: createMockIcon('Linkedin'),
  Youtube: createMockIcon('Youtube'),
  // Add more icons as needed
};

// 兜底：未列出的图标按需生成，避免新页面因缺图标 mock 直接渲染失败
module.exports = new Proxy(module.exports, {
  get(target, key) {
    if (key in target) return target[key];
    if (typeof key === 'string' && /^[A-Z]/.test(key)) {
      target[key] = createMockIcon(key);
      return target[key];
    }
    return target[key];
  },
});
