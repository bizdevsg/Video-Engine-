import React from 'react';
import { Wand2, CheckCircle, Video, Info } from 'lucide-react';
import { motion } from 'motion/react';

const presets = [
  { id: 1, name: 'Neon Noir', image: 'https://picsum.photos/seed/neon/400/225' },
  { id: 2, name: 'Hyper-Spatial', image: 'https://picsum.photos/seed/space2/400/225', active: true },
  { id: 3, name: 'Monolith', image: 'https://picsum.photos/seed/brutalist/400/225' },
  { id: 4, name: 'Ethereal', image: 'https://picsum.photos/seed/dream/400/225' },
];

export default function Studio() {
  return (
    <div className="relative min-h-[calc(100vh-64px)] overflow-y-auto">
      {/* Ambient Background */}
      <div className="absolute inset-0 pointer-events-none opacity-20 overflow-hidden">
        <div className="absolute top-[-10%] right-[-10%] w-[600px] h-[600px] bg-primary/20 blur-[120px] rounded-full"></div>
        <div className="absolute bottom-[-10%] left-[-10%] w-[500px] h-[500px] bg-secondary/10 blur-[100px] rounded-full"></div>
      </div>

      <div className="max-w-5xl mx-auto px-8 py-12 relative z-10">
        <section className="mb-12">
          <label className="block text-sm font-medium text-on-surface-variant mb-4 tracking-widest uppercase">Global Prompt</label>
          <div className="relative group">
            <textarea 
              className="w-full bg-surface-container-low border border-outline-variant/20 rounded-xl p-8 text-2xl md:text-3xl font-light text-white focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all resize-none min-h-[200px] placeholder:text-surface-container-highest"
              placeholder="Describe the cinematic world you wish to witness..."
            />
            <div className="absolute bottom-6 right-6 flex items-center gap-3">
              <span className="text-xs text-on-surface-variant/40">0 / 500</span>
              <button className="p-2 rounded-lg bg-surface-container hover:bg-surface-container-high text-primary transition-colors">
                <Wand2 className="w-5 h-5" />
              </button>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start mb-16">
          <div className="md:col-span-8 flex flex-col gap-8">
            <div className="bg-surface-container-low rounded-xl p-6">
              <header className="flex justify-between items-center mb-6">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">Style Presets</h3>
                <button className="text-xs text-primary font-medium hover:underline">View all</button>
              </header>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {presets.map((preset) => (
                  <div key={preset.id} className="group cursor-pointer">
                    <div className={`aspect-video rounded-lg overflow-hidden relative mb-2 border-2 transition-all
                      ${preset.active ? 'border-primary' : 'border-transparent group-hover:border-primary/50'}`}>
                      <img 
                        src={preset.image} 
                        alt={preset.name} 
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                      <div className={`absolute inset-0 transition-colors ${preset.active ? 'bg-primary/20' : 'bg-black/40 group-hover:bg-black/20'}`}></div>
                      {preset.active && (
                        <div className="absolute top-2 right-2">
                          <CheckCircle className="w-4 h-4 text-white fill-primary" />
                        </div>
                      )}
                    </div>
                    <span className={`text-xs transition-colors ${preset.active ? 'font-bold text-white' : 'font-medium text-on-surface-variant group-hover:text-white'}`}>
                      {preset.name}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="md:col-span-4 flex flex-col gap-6">
            <div className="bg-surface-container rounded-xl p-6">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider mb-6">Parameters</h3>
              
              <div className="mb-8">
                <label className="block text-xs font-medium text-on-surface-variant mb-3">Aspect Ratio</label>
                <div className="flex gap-2">
                  <button className="flex-1 py-3 rounded-lg bg-surface-container-high text-white text-xs font-bold border-2 border-primary">16:9</button>
                  <button className="flex-1 py-3 rounded-lg bg-surface-container-low text-on-surface-variant text-xs font-medium hover:bg-surface-container-high transition-colors">9:16</button>
                  <button className="flex-1 py-3 rounded-lg bg-surface-container-low text-on-surface-variant text-xs font-medium hover:bg-surface-container-high transition-colors">1:1</button>
                </div>
              </div>

              <div className="mb-8">
                <div className="flex justify-between items-center mb-3">
                  <label className="text-xs font-medium text-on-surface-variant">Duration</label>
                  <span className="text-xs font-bold text-primary">15s</span>
                </div>
                <div className="relative h-1.5 bg-surface-container-low rounded-full">
                  <div className="absolute left-0 top-0 h-full w-[60%] creation-gradient rounded-full"></div>
                  <div className="absolute left-[60%] top-1/2 -translate-y-1/2 w-4 h-4 bg-white rounded-full shadow-lg cursor-pointer"></div>
                </div>
                <div className="flex justify-between mt-2">
                  <span className="text-[10px] text-on-surface-variant/40">5s</span>
                  <span className="text-[10px] text-on-surface-variant/40">30s</span>
                </div>
              </div>

              <div className="flex justify-between items-center bg-surface-container-low p-3 rounded-lg">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded bg-secondary/10 flex items-center justify-center">
                    <Info className="w-4 h-4 text-secondary" />
                  </div>
                  <span className="text-xs font-medium text-white">4K Render Mode</span>
                </div>
                <div className="w-10 h-5 bg-primary rounded-full relative cursor-pointer">
                  <div className="absolute right-0.5 top-0.5 w-4 h-4 bg-white rounded-full"></div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-auto pt-8 border-t border-outline-variant/10">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-6">
              <div className="flex -space-x-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="w-8 h-8 rounded-full border-2 border-background overflow-hidden">
                    <img src={`https://picsum.photos/seed/user${i}/100/100`} alt="Artist" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  </div>
                ))}
                <div className="w-8 h-8 rounded-full border-2 border-background bg-surface-container-high flex items-center justify-center text-[10px] font-bold text-white">
                  +12
                </div>
              </div>
              <p className="text-xs text-on-surface-variant">Joined by <span className="text-white font-medium">14 designers</span> in this session</p>
            </div>
            <button className="group relative w-full md:w-auto overflow-hidden rounded-xl">
              <div className="absolute inset-0 creation-gradient opacity-80 group-hover:opacity-100 transition-opacity"></div>
              <div className="relative px-12 py-5 flex items-center justify-center gap-3 active:scale-95 duration-200">
                <span className="text-white font-black tracking-widest uppercase">Generate Cinematic World</span>
                <Video className="w-5 h-5 text-white fill-current" />
              </div>
            </button>
          </div>
          <div className="mt-4 text-center">
            <span className="text-[10px] text-on-surface-variant/40 uppercase tracking-[0.2em]">Estimated Render Time: 45 Seconds • 12 Credits</span>
          </div>
        </div>
      </div>
    </div>
  );
}
