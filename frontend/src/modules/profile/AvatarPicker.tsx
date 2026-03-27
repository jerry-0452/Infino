import React, { useState, useMemo } from 'react';
import { X, Camera, Trash2, Bot, Users, Settings, Palette, Zap, Loader2, User, UserCheck, RefreshCw } from 'lucide-react';
import { cn } from '../../utils/cn';

const CATEGORIES = [
  { id: 'avataaars', label: 'Identity', icon: Users },
  { id: 'personas', label: 'Persona', icon: Users },
  { id: 'bottts-neutral', label: 'Bottts', icon: Bot },
];

/**
 * DiceBear v9 Avataaars Options (Strict Schema Sync)
 * Based on: https://api.dicebear.com/9.x/avataaars/schema.json
 */
const CUSTOM_OPTIONS: Record<string, string[]> = {
  top: [
    'bigHair', 'bob', 'bun', 'curly', 'curvy', 'dreads', 'frida', 'fro', 'froBand', 
    'longButNotTooLong', 'miaWallace', 'shavedSides', 'straight01', 'straight02', 
    'straightAndStrand', 'dreads01', 'dreads02', 'frizzle', 'shaggy', 'shaggyMullet', 
    'shortCurly', 'shortFlat', 'shortRound', 'shortWaved', 'sides', 'theCaesar', 
    'theCaesarAndSidePart', 'hat', 'hijab', 'turban', 'winterHat1', 'winterHat02', 
    'winterHat03', 'winterHat04'
  ],
  accessories: ['none', 'eyepatch', 'kurt', 'prescription01', 'prescription02', 'round', 'sunglasses', 'wayfarers'],
  hairColor: ['2c1b18', '4a312c', '72413b', 'a55728', 'b58143', 'c93305', 'e8bc1a', 'f59700', 'ecad80', 'ffffff'],
  facialHair: ['none', 'beardLight', 'beardMajestic', 'beardMedium', 'moustacheFancy', 'moustacheMagnum'],
  clothing: ['blazerAndShirt', 'blazerAndSweater', 'collarAndSweater', 'graphicShirt', 'hoodie', 'overall', 'shirtCrewNeck', 'shirtScoopNeck', 'shirtVNeck'],
  eyes: ['default', 'closed', 'cry', 'eyeRoll', 'happy', 'hearts', 'side', 'squint', 'surprised', 'wink', 'winkWacky', 'xDizzy'],
  eyebrows: ['default', 'angry', 'angryNatural', 'defaultNatural', 'flatNatural', 'frownNatural', 'raisedExcited', 'raisedExcitedNatural', 'sadConcerned', 'sadConcernedNatural', 'unibrowNatural', 'upDown', 'upDownNatural'],
  mouth: ['smile', 'concerned', 'default', 'disbelief', 'eating', 'grimace', 'sad', 'screamOpen', 'serious', 'tongue', 'twinkle', 'vomit']
};

const HAIR_COLOR_NAMES: Record<string, string> = {
  '2c1b18': 'Midnight Black', '4a312c': 'Dark Brown', '72413b': 'Chestnut',
  'a55728': 'Auburn', 'b58143': 'Golden Blonde', 'c93305': 'Red Ember',
  'e8bc1a': 'Sunlight Gold', 'f59700': 'Blaze Orange', 'ecad80': 'Soft Peach', 'ffffff': 'Pure White'
};

const VALID_SKIN_COLORS = ['614335', 'd08b5b', 'ae5d29', 'edb98a', 'ffdbb4', 'fd9841', 'f8d25c'];
const VALID_CLOTHES_COLORS = ['262e33', '5199e4', '65c9ff', '7735e4', '929598', 'a44840', 'af1c1c', 'e6e6e6', 'ed9900', 'f4d150', 'ff5c5c', 'ffafb9', 'ffffb1'];

const GENERATE_PRESETS = (seedOffset: number = 0) => {
  const seeds = ['Aria', 'Luna', 'Mila', 'Felix', 'Max', 'Jack', 'Oliver', 'Charlie', 'Zoe', 'Mia', 'Leo', 'Alf'];
  return [
    ...seeds.map(s => ({ id: `a-${s}`, url: `https://api.dicebear.com/9.x/avataaars/svg?seed=${s}${seedOffset}&backgroundColor=ffffff&backgroundType=solid`, category: 'avataaars' })),
    ...seeds.map(s => ({ id: `l-${s}`, url: `https://api.dicebear.com/9.x/personas/svg?seed=${s}${seedOffset}&backgroundColor=ffffff&backgroundType=solid`, category: 'personas' })),
    ...seeds.slice(0, 8).map(s => ({ id: `b-${s}`, url: `https://api.dicebear.com/9.x/bottts-neutral/svg?seed=${s}${seedOffset}&backgroundColor=ffffff&backgroundType=solid`, category: 'bottts-neutral' })),
  ];
};

interface AvatarPickerProps {
  currentAvatar?: string;
  onSelect: (url: string | null) => void;
  onClose: () => void;
  error?: string;
}

interface PresetAvatar {
  id: string;
  url: string;
  category: string;
}

export const AvatarPicker: React.FC<AvatarPickerProps> = ({ currentAvatar, onSelect, onClose, error: propError }) => {
  const [activeTab, setActiveTab] = useState<'presets' | 'customizer'>(currentAvatar?.includes('custom') ? 'customizer' : 'presets');
  const [activeCategory, setActiveCategory] = useState('avataaars');
  const [seedOffset, setSeedOffset] = useState(0);
  const [previewLoaded, setPreviewLoaded] = useState(false);
  const [previewError, setPreviewError] = useState(false);
  const [isRotating, setIsRotating] = useState(false);
  const [gender, setGender] = useState<'male' | 'female' | 'neutral'>('neutral');
  
  const [customOptions, setCustomOptions] = useState({
    seed: 'forge-' + Math.floor(Math.random() * 100000),
    top: 'shortFlat',
    accessories: 'none',
    hairColor: '2c1b18',
    facialHair: 'none',
    clothing: 'shirtCrewNeck',
    eyes: 'default',
    eyebrows: 'default',
    mouth: 'smile',
    skinColor: 'ffdbb4',
    clothesColor: '5199e4',
    backgroundColor: 'ffffff',
    radius: '0',
    flip: false,
    rotate: '0'
  });

  const presets = useMemo(() => GENERATE_PRESETS(seedOffset), [seedOffset]);

  const customAvatarUrl = useMemo(() => {
    const params = new URLSearchParams();
    params.set('seed', customOptions.seed);
    
    // Only set if not 'none' (some parameters fail on DiceBear if invalid value passed)
    if (customOptions.top !== 'none') params.set('top', customOptions.top);
    if (customOptions.accessories !== 'none') params.set('accessories', customOptions.accessories);
    if (customOptions.facialHair !== 'none') params.set('facialHair', customOptions.facialHair);
    
    params.set('clothing', customOptions.clothing);
    params.set('eyes', customOptions.eyes);
    params.set('eyebrows', customOptions.eyebrows);
    params.set('mouth', customOptions.mouth);
    params.set('hairColor', customOptions.hairColor);
    params.set('skinColor', customOptions.skinColor);
    params.set('clothesColor', customOptions.clothesColor);
    params.set('backgroundColor', customOptions.backgroundColor);
    params.set('backgroundType', 'solid');
    params.set('radius', customOptions.radius);
    params.set('flip', customOptions.flip.toString());
    params.set('rotate', customOptions.rotate);

    // Probability management to prevent random artifacting (like unwanted mustaches)
    if (gender === 'female' || customOptions.facialHair === 'none') {
      params.set('facialHairProbability', '0');
    } else {
      params.set('facialHairProbability', '100');
    }
    
    return `https://api.dicebear.com/9.x/avataaars/svg?${params.toString()}`;
  }, [customOptions]);

  const handleShuffle = () => {
    if (activeTab === 'presets') {
      setSeedOffset(prev => prev + 1);
    } else {
      setCustomOptions(prev => ({ 
        ...prev, 
        seed: 'forge-' + Math.floor(Math.random() * 100000),
        // Keep other options as is or randomize some
      }));
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) return;
      const reader = new FileReader();
      reader.onloadend = () => onSelect(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const currentOptions = useMemo(() => {
    const options = { ...CUSTOM_OPTIONS };
    if (gender === 'male') {
      options.top = CUSTOM_OPTIONS.top.filter(t => !['bigHair', 'bob', 'bun', 'frida', 'frizzle', 'hijab', 'longButNotTooLong', 'miaWallace'].includes(t));
    } else if (gender === 'female') {
      options.top = CUSTOM_OPTIONS.top.filter(t => !['theCaesar', 'theCaesarAndSidePart', 'sides', 'shortFlat', 'shortRound', 'shavedSides', 'theCaesar'].includes(t));
      options.facialHair = ['none'];
    }
    return options;
  }, [gender]);

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/90 backdrop-blur-3xl animate-in fade-in duration-500">
      <div className="bg-[#0b0f1a] w-full max-w-7xl border border-white/10 rounded-[48px] shadow-[0_0_100px_rgba(0,0,0,1)] overflow-hidden flex flex-col max-h-[92vh] transition-all transform animate-in zoom-in-95 duration-500">
        
        {/* TOP BAR */}
        <div className="p-8 border-b border-white/5 bg-white/[0.02] flex items-center justify-between">
          <div className="flex items-center gap-6">
            <div className="w-14 h-14 bg-blue-600 rounded-2xl flex items-center justify-center shadow-2xl shadow-blue-600/20">
              <Zap className="w-8 h-8 text-white" />
            </div>
            <div>
              <h2 className="text-2xl font-black text-white tracking-widest uppercase italic">Identity Forge</h2>
              <div className="flex items-center gap-3 mt-1">
                 <div className={cn("w-1.5 h-1.5 rounded-full animate-pulse", propError ? "bg-red-500" : "bg-emerald-500")} />
                 <p className={cn("text-[9px] font-bold uppercase tracking-[0.4em]", propError ? "text-red-400" : "text-slate-500")}>
                   {propError || "Neural Link Stable • Protocol 9.8 Alpha"}
                 </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <label className="flex items-center gap-3 h-12 px-6 bg-white/5 border border-white/10 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-white/10 cursor-pointer transition-all active:scale-95">
              <Camera className="w-4 h-4" />
              Upload Image
              <input type="file" className="hidden" accept="image/*" onChange={handleFileChange} />
            </label>
            <button onClick={onClose} className="w-12 h-12 flex items-center justify-center hover:bg-white/5 text-slate-500 hover:text-white rounded-2xl transition-all border border-white/10">
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* TABS & SHUFFLE */}
        <div className="px-8 mt-8 flex items-center justify-between">
            <div className="flex p-1.5 bg-white/[0.03] rounded-3xl border border-white/5">
                <button 
                  onClick={() => setActiveTab('presets')}
                  className={cn(
                    "px-8 py-3 rounded-2xl text-[11px] font-black uppercase tracking-widest transition-all",
                    activeTab === 'presets' ? "bg-white text-black shadow-xl scale-105" : "text-slate-500 hover:text-white"
                  )}
                >
                  Archives
                </button>
                <button 
                  onClick={() => setActiveTab('customizer')}
                  className={cn(
                    "px-8 py-3 rounded-2xl text-[11px] font-black uppercase tracking-widest transition-all flex items-center gap-2",
                    activeTab === 'customizer' ? "bg-blue-600 text-white shadow-xl scale-105" : "text-slate-500 hover:text-white"
                  )}
                >
                  <Palette className="w-4 h-4" />
                  Customizer
                </button>
            </div>

            <button 
              onClick={handleShuffle}
              className="flex items-center gap-2 px-6 h-12 rounded-2xl bg-amber-500/10 text-amber-500 border border-amber-500/20 text-[10px] font-black uppercase tracking-widest hover:bg-amber-500 hover:text-white transition-all active:scale-95"
            >
              <RefreshCw className="w-4 h-4" />
              Regenerate
            </button>
        </div>

        {/* CONTENT */}
        <div className="flex-1 overflow-y-auto custom-scrollbar px-8 py-8">
           {activeTab === 'presets' ? (
              <div className="space-y-10">
                 <div className="flex items-center gap-4 overflow-x-auto no-scrollbar pb-2">
                    {CATEGORIES.map(cat => (
                      <button
                        key={cat.id}
                        onClick={() => setActiveCategory(cat.id)}
                        className={cn(
                          "flex items-center gap-3 px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border",
                          activeCategory === cat.id 
                            ? "bg-white text-black border-white shadow-lg" 
                            : "bg-white/5 text-slate-500 border-white/5 hover:border-white/10"
                        )}
                      >
                        <cat.icon className="w-4 h-4" />
                        {cat.label}
                      </button>
                    ))}
                 </div>

                 <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-4">
                    <button
                      onClick={() => onSelect(null)}
                      className="aspect-square rounded-[32px] border-2 border-dashed border-white/10 flex flex-col items-center justify-center gap-2 hover:bg-red-500/5 hover:border-red-500/50 transition-all group"
                    >
                      <Trash2 className="w-8 h-8 text-slate-600 group-hover:text-red-500" />
                      <span className="text-[8px] font-black text-slate-600 uppercase">Clear</span>
                    </button>

                    {presets.filter(p => p.category === activeCategory).map((avatar: PresetAvatar) => (
                      <button
                        key={avatar.id}
                        onClick={() => onSelect(avatar.url)}
                        className={cn(
                          "aspect-square rounded-[32px] border-2 transition-all relative group bg-white/5",
                          currentAvatar === avatar.url ? "border-blue-600 bg-blue-600/10 scale-105 shadow-2xl z-10" : "border-transparent hover:border-white/20"
                        )}
                      >
                        <img src={avatar.url} alt="ID" className="w-full h-full object-contain p-2" />
                      </button>
                    ))}
                 </div>
              </div>
           ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 py-4">
                 {/* PREVIEW PANEL */}
                 <div className="lg:col-span-5 space-y-8">
                    <div className="relative w-full aspect-square rounded-[64px] bg-[#0f1420] shadow-[0_40px_100px_rgba(0,0,0,0.6)] flex items-center justify-center p-12 overflow-hidden border border-white/10 group">
                       <div className="absolute inset-0 bg-gradient-to-br from-blue-600/5 to-transparent opacity-50" />
                       
                       {(!previewLoaded && !previewError) && (
                          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#0f1420]/80 backdrop-blur-md">
                             <Loader2 className="w-12 h-12 text-blue-500 animate-spin" />
                             <p className="text-[10px] font-black text-blue-500 mt-4 uppercase tracking-[0.4em]">Calibrating Neural Sync...</p>
                          </div>
                       )}

                       {previewError ? (
                          <div className="flex flex-col items-center gap-6 text-slate-500">
                              <Bot className="w-20 h-20 opacity-20" />
                              <p className="text-[11px] font-black uppercase tracking-[0.3em] text-red-500">Sync Failure Detected</p>
                              <button onClick={() => setPreviewError(false)} className="px-8 py-3 bg-red-500/10 border border-red-500/30 rounded-xl text-[9px] font-black text-red-500 uppercase tracking-widest hover:bg-red-500 hover:text-white transition-all">Retry Neural Link</button>
                          </div>
                       ) : (
                          <div className={cn(
                             "w-full h-full relative transition-all duration-700",
                             previewLoaded ? "opacity-100 scale-100" : "opacity-0 scale-95",
                             isRotating && "animate-spin-slow"
                          )}>
                            <img 
                              src={customAvatarUrl} 
                              alt="Neural Model" 
                              className="w-full h-full object-contain drop-shadow-[0_0_40px_rgba(37,99,235,0.4)]"
                              onLoad={() => setPreviewLoaded(true)}
                              onError={() => setPreviewError(true)}
                              key={customAvatarUrl}
                            />
                          </div>
                       )}
                       
                       <div className="absolute top-8 left-1/2 -translate-x-1/2 px-4 py-1.5 bg-black/40 border border-white/5 rounded-full backdrop-blur-md">
                          <span className="text-[8px] font-black text-slate-400 uppercase tracking-[0.5em]">Identity Model V1.0</span>
                       </div>
                    </div>

                    <div className="flex flex-col gap-4">
                        <button 
                           onClick={() => onSelect(customAvatarUrl)}
                           className="w-full py-6 bg-blue-600 text-white rounded-[24px] text-[16px] font-black uppercase tracking-[0.3em] shadow-3xl shadow-blue-600/30 hover:bg-blue-700 transition-all active:scale-95"
                        >
                           Establish Identity
                        </button>
                        <button 
                           onClick={() => setIsRotating(!isRotating)}
                           className={cn(
                             "w-full py-3.5 rounded-2xl border-2 transition-all text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-3",
                             isRotating ? "bg-emerald-500/10 border-emerald-500/50 text-emerald-500" : "bg-white/5 border-white/10 text-slate-500 hover:bg-white/10"
                           )}
                        >
                           <RefreshCw className={cn("w-4 h-4", isRotating && "animate-spin")} />
                           360° Preview: {isRotating ? "Online" : "Static"}
                        </button>
                    </div>
                 </div>

                 {/* CONTROLS PANEL */}
                 <div className="lg:col-span-7 space-y-12 pb-20">
                    <div className="p-8 rounded-[40px] bg-white/[0.02] border border-white/5 space-y-8">
                       <p className="text-[11px] font-black text-blue-500/60 uppercase tracking-[0.4em] ml-2">Neural Base Selection</p>
                       <div className="grid grid-cols-3 gap-4">
                          {[
                            { id: 'male', label: 'Masculine', icon: User },
                            { id: 'female', label: 'Feminine', icon: UserCheck },
                            { id: 'neutral', label: 'Synthetic', icon: Bot }
                          ].map(g => (
                            <button
                               key={g.id}
                               onClick={() => {
                                  setGender(g.id as any);
                                  if (g.id === 'female') {
                                     setCustomOptions(prev => ({ ...prev, top: 'straight01', facialHair: 'none' }));
                                  } else if (g.id === 'male') {
                                     setCustomOptions(prev => ({ ...prev, top: 'shortFlat', facialHair: 'beardLight' }));
                                  }
                               }}
                               className={cn(
                                  "flex flex-col items-center gap-4 p-6 rounded-3xl border transition-all",
                                  gender === g.id ? "bg-white text-black border-white shadow-2xl scale-105" : "bg-white/5 border-white/10 text-slate-500 hover:bg-white/10"
                               )}
                            >
                               <g.icon className="w-8 h-8" />
                               <span className="text-[10px] font-black uppercase tracking-widest">{g.label}</span>
                            </button>
                          ))}
                       </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 px-2">
                       {Object.entries(currentOptions).map(([key, options]) => (
                          <div key={key} className="space-y-3">
                             <label className="text-[9px] font-black text-slate-500 uppercase tracking-[0.4em] ml-4 flex items-center gap-2">
                               <Palette className="w-3 h-3 text-blue-500" />
                               {key}
                             </label>
                             <select 
                               className="w-full h-14 bg-white/5 border border-white/10 rounded-[20px] px-6 text-[11px] font-bold uppercase tracking-widest text-white focus:border-blue-600 outline-none hover:bg-white/10 transition-all appearance-none cursor-pointer"
                               value={(customOptions as any)[key]}
                               onChange={(e) => setCustomOptions(prev => ({ ...prev, [key]: e.target.value }))}
                             >
                                {options.map(opt => (
                                  <option key={opt} value={opt} className="bg-[#0b0f1a] text-white">
                                     {key === 'hairColor' ? (HAIR_COLOR_NAMES[opt] || opt.toUpperCase()) : opt.replace(/([A-Z0-9])/g, ' $1').trim().toUpperCase()}
                                  </option>
                                ))}
                             </select>
                          </div>
                       ))}

                       <div className="space-y-3">
                            <label className="text-[9px] font-black text-slate-500 uppercase tracking-[0.4em] ml-4 flex items-center gap-2">
                               <Settings className="w-3 h-3 text-blue-500" />
                               Radius Protocol
                            </label>
                            <select 
                               className="w-full h-14 bg-white/5 border border-white/10 rounded-[20px] px-6 text-[11px] font-bold uppercase tracking-widest text-white focus:border-blue-600 outline-none hover:bg-white/10 appearance-none"
                               value={customOptions.radius}
                               onChange={(e) => setCustomOptions(prev => ({ ...prev, radius: e.target.value }))}
                            >
                               <option value="0" className="bg-[#0b0f1a]">Sharp (0%)</option>
                               <option value="15" className="bg-[#0b0f1a]">Soft (15%)</option>
                               <option value="30" className="bg-[#0b0f1a]">Rounded (30%)</option>
                               <option value="50" className="bg-[#0b0f1a]">Circular (50%)</option>
                            </select>
                       </div>

                       <div className="space-y-3">
                            <label className="text-[9px] font-black text-slate-500 uppercase tracking-[0.4em] ml-4 flex items-center gap-2">
                               <Settings className="w-3 h-3 text-blue-500" />
                               Spatial Orientation
                            </label>
                            <div className="flex gap-4">
                                <button 
                                   onClick={() => setCustomOptions(prev => ({ ...prev, flip: !prev.flip }))}
                                   className={cn(
                                       "flex-1 h-14 rounded-[20px] border transition-all text-[9px] font-black uppercase tracking-widest",
                                       customOptions.flip ? "bg-blue-600 text-white border-blue-400" : "bg-white/5 border-white/10 text-slate-500"
                                   )}
                                >
                                   Flip Axis: {customOptions.flip ? "Mirror" : "Base"}
                                </button>
                                <select 
                                   className="flex-1 px-4 bg-white/5 border border-white/10 rounded-[20px] text-[9px] font-black uppercase tracking-widest text-white appearance-none"
                                   value={customOptions.rotate}
                                   onChange={(e) => setCustomOptions(prev => ({ ...prev, rotate: e.target.value }))}
                                >
                                   <option value="0" className="bg-[#0b0f1a]">0° Deg</option>
                                   <option value="90" className="bg-[#0b0f1a]">90° Deg</option>
                                   <option value="180" className="bg-[#0b0f1a]">180° Deg</option>
                                   <option value="270" className="bg-[#0b0f1a]">270° Deg</option>
                                </select>
                            </div>
                       </div>
                    </div>

                    <div className="pt-10 border-t border-white/5 grid grid-cols-1 md:grid-cols-2 gap-12">
                       <div className="space-y-6 px-2">
                          <p className="text-[10px] font-black text-slate-600 uppercase tracking-[0.4em] ml-2">Neural Skin Tone</p>
                          <div className="flex flex-wrap gap-3">
                             {VALID_SKIN_COLORS.map(color => (
                               <button
                                 key={color}
                                 onClick={() => setCustomOptions(prev => ({ ...prev, skinColor: color }))}
                                 className={cn(
                                   "w-10 h-10 rounded-xl border-2 transition-all shadow-lg",
                                   customOptions.skinColor === color ? "border-blue-500 scale-110" : "border-white/10 hover:border-white/30"
                                 )}
                                 style={{ backgroundColor: `#${color}` }}
                               />
                             ))}
                          </div>
                       </div>
                       <div className="space-y-6 px-2">
                          <p className="text-[10px] font-black text-slate-600 uppercase tracking-[0.4em] ml-2">Apparel Component Color</p>
                          <div className="flex flex-wrap gap-3">
                             {VALID_CLOTHES_COLORS.map(color => (
                               <button
                                 key={color}
                                 onClick={() => setCustomOptions(prev => ({ ...prev, hairColor: color, clothesColor: color }))}
                                 className={cn(
                                   "w-10 h-10 rounded-xl border-2 transition-all shadow-lg",
                                   customOptions.clothesColor === color ? "border-blue-500 scale-110" : "border-white/10 hover:border-white/30"
                                 )}
                                 style={{ backgroundColor: `#${color}` }}
                               />
                             ))}
                          </div>
                       </div>
                    </div>
                 </div>
              </div>
           )}
        </div>
      </div>
    </div>
  );
};
