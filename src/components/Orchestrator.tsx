import React from 'react';
import { Play, RefreshCw, Edit3, AudioLines, Plus, PlayCircle } from 'lucide-react';
import { motion } from 'motion/react';

const scenes = [
  {
    id: '01',
    title: 'The Obsidian Gates',
    status: 'Rendering... 84%',
    statusColor: 'text-secondary',
    statusBg: 'bg-secondary/10',
    prompt: 'Cinematic wide shot of massive obsidian gates emerging from a sea of purple liquid. High-contrast lighting, volumetric fog, ethereal glow from the gate inscriptions.',
    script: '"In the silence of the void, the ancient structure began its slow, inevitable ascent."',
    timecode: '00:00 - 00:05',
    audio: 'Deep subterranean rumble, mechanical grinding, choral ambient swell.',
    image: 'https://picsum.photos/seed/gates/800/450',
    progress: 84
  },
  {
    id: '02',
    title: 'Stellar Drift',
    status: 'Final Polish',
    statusColor: 'text-tertiary',
    statusBg: 'bg-tertiary/10',
    prompt: 'A slow tracking shot following a reconnaissance drone through the cooling vents of the orbital station. Neon sparks, steam vents, and distant stars visible through lattices.',
    script: '"Scanning for anomalies. The signal is faint, but consistent. We are not alone out here."',
    timecode: '00:05 - 00:12',
    audio: 'High-frequency ping, metallic clicking, hum of fusion engines.',
    image: 'https://picsum.photos/seed/drift/800/450',
    progress: 100
  }
];

export default function Orchestrator() {
  return (
    <div className="max-w-[1600px] mx-auto p-6 lg:p-10">
      <header className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-6">
        <div>
          <h1 className="text-4xl md:text-5xl font-black tracking-tighter text-white mb-2">Scene Orchestrator</h1>
          <p className="text-on-surface-variant max-w-2xl text-lg">Direct your synthetic environments with precision strings and temporal logic.</p>
        </div>
        <div className="flex gap-3">
          <button className="bg-surface-container-high text-white font-semibold px-6 py-3 rounded-xl hover:bg-surface-container-highest transition-all flex items-center gap-2">
            <PlayCircle className="w-5 h-5" />
            Preview All
          </button>
          <button className="bg-creation-gradient text-white font-bold px-8 py-3 rounded-xl transition-all shadow-lg shadow-primary/10 active:scale-95">
            Render Final
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-12">
        {scenes.map((scene) => (
          <motion.section 
            key={scene.id}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="group flex flex-col lg:flex-row gap-8 items-start bg-surface-container-low rounded-[2rem] p-8 hover:bg-surface-container transition-all duration-500"
          >
            <div className="w-full lg:w-[480px] shrink-0">
              <div className="relative aspect-video rounded-2xl overflow-hidden bg-surface-container-lowest border border-outline-variant/10 shadow-2xl">
                <img 
                  src={scene.image} 
                  alt={scene.title} 
                  className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity"
                  referrerPolicy="no-referrer"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent flex items-end p-6">
                  <div className="flex flex-col w-full gap-3">
                    <div className="flex flex-col gap-1">
                      <div className="flex justify-between text-[10px] font-mono text-white/70 px-1">
                        <span>00:00.00</span>
                        <span>00:07.00</span>
                      </div>
                      <div className="h-1.5 w-full bg-white/20 rounded-full relative overflow-hidden">
                        <motion.div 
                          initial={{ width: 0 }}
                          animate={{ width: `${scene.progress}%` }}
                          className="absolute left-0 top-0 bottom-0 bg-primary rounded-full"
                        />
                      </div>
                    </div>
                    <div className="flex w-full justify-between items-center">
                      <div className="flex gap-2 items-center">
                        <button className="w-8 h-8 rounded-full bg-primary text-primary-container flex items-center justify-center hover:scale-105 active:scale-95 transition-all">
                          <Play className="w-4 h-4 fill-current" />
                        </button>
                        <button className="bg-white/10 backdrop-blur-md text-white px-3 py-1.5 rounded-lg text-[10px] font-bold hover:bg-white/20 transition-all flex items-center gap-1.5">
                          <RefreshCw className="w-3.5 h-3.5" /> Regenerate
                        </button>
                        <button className="bg-white/10 backdrop-blur-md text-white px-3 py-1.5 rounded-lg text-[10px] font-bold hover:bg-white/20 transition-all flex items-center gap-1.5">
                          <Edit3 className="w-3.5 h-3.5" /> Edit
                        </button>
                      </div>
                      <span className="text-white/70 text-[10px] font-mono bg-black/40 px-2 py-1 rounded">
                        {scene.progress === 100 ? 'Ready' : '4K · 24FPS'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex-grow space-y-6">
              <div className="flex justify-between items-start">
                <div>
                  <span className="text-primary font-bold tracking-widest text-[10px] uppercase">Scene {scene.id}</span>
                  <h2 className="text-2xl font-bold text-white mt-1">{scene.title}</h2>
                </div>
                <div className="text-right">
                  <span className={`font-mono text-sm ${scene.statusColor} ${scene.statusBg} px-3 py-1 rounded-full border border-current/20`}>
                    {scene.status}
                  </span>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-on-surface-variant mb-2 block uppercase tracking-wider">Visual Prompt</label>
                  <div className="bg-surface-container-lowest rounded-xl p-4 border border-outline-variant/10">
                    <p className="text-on-surface leading-relaxed text-sm">{scene.prompt}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-surface-container-high rounded-xl p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] text-on-surface-variant font-bold uppercase tracking-widest">Script Segment</span>
                      <span className="font-mono text-xs text-primary">{scene.timecode}</span>
                    </div>
                    <p className="text-sm text-on-surface-variant italic">{scene.script}</p>
                  </div>
                  <div className="bg-surface-container-high rounded-xl p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] text-on-surface-variant font-bold uppercase tracking-widest">Audio / SFX</span>
                      <AudioLines className="w-4 h-4 text-on-surface-variant" />
                    </div>
                    <p className="text-sm text-on-surface-variant">{scene.audio}</p>
                  </div>
                </div>
              </div>
            </div>
          </motion.section>
        ))}

        <button className="w-full border-2 border-dashed border-outline-variant/20 rounded-[2rem] py-16 flex flex-col items-center justify-center gap-4 group hover:border-primary/50 transition-all">
          <div className="w-16 h-16 rounded-full bg-surface-container-high flex items-center justify-center group-hover:scale-110 transition-transform">
            <Plus className="w-8 h-8 text-primary" />
          </div>
          <div className="text-center">
            <span className="text-white font-bold text-lg">Initialize New Scene</span>
            <p className="text-on-surface-variant text-sm">Shift + N to create instantly</p>
          </div>
        </button>
      </div>
    </div>
  );
}
