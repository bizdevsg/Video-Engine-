import React from 'react';
import { Search, Filter, MoreVertical, Calendar, Zap, Download, Share2, Plus } from 'lucide-react';
import { motion } from 'motion/react';

const projects = [
  {
    id: 1,
    title: 'Cyber-Punk Neon Streets',
    date: 'Oct 24, 2023',
    quality: '4K Ultra',
    image: 'https://picsum.photos/seed/cyberpunk/800/450'
  },
  {
    id: 2,
    title: 'Quantum Void V5',
    date: 'Nov 02, 2023',
    quality: 'Cinematic',
    image: 'https://picsum.photos/seed/quantum/800/450'
  },
  {
    id: 3,
    title: 'Liquid Chrome Motion',
    date: 'Nov 12, 2023',
    quality: '24 FPS',
    image: 'https://picsum.photos/seed/chrome/800/450'
  },
  {
    id: 4,
    title: 'Interstellar Horizon',
    date: 'Nov 15, 2023',
    quality: '8K Sequence',
    image: 'https://picsum.photos/seed/space/800/450'
  },
  {
    id: 5,
    title: 'Nebula Overgrowth',
    date: 'Nov 20, 2023',
    quality: 'Environment',
    image: 'https://picsum.photos/seed/nebula/800/450'
  }
];

export default function Library({ onProjectClick }: { onProjectClick: () => void }) {
  return (
    <div className="p-8 lg:p-12">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
        <div>
          <h1 className="text-4xl font-extrabold tracking-tighter text-white mb-2">Project Library</h1>
          <p className="text-on-surface-variant max-w-md">Access and manage your synthetic world generations and master sequences.</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-4 items-center">
          <div className="relative group w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant group-focus-within:text-primary transition-colors w-5 h-5" />
            <input 
              type="text" 
              placeholder="Search projects..." 
              className="w-full bg-surface-container-low border border-outline-variant/20 rounded-xl py-2.5 pl-10 pr-4 text-sm text-white focus:outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 transition-all"
            />
          </div>
          <button className="flex items-center gap-2 bg-surface-container text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-surface-container-high transition-colors">
            <Filter className="w-4 h-4" />
            Recently Edited
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-8">
        {projects.map((project) => (
          <motion.div 
            key={project.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            whileHover={{ y: -4 }}
            className="group relative bg-surface-container rounded-xl overflow-hidden shadow-2xl transition-all"
          >
            <div className="aspect-video w-full overflow-hidden relative">
              <img 
                src={project.image} 
                alt={project.title} 
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-0 bg-surface-container-low/80 backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col items-center justify-center gap-4 p-6">
                <button 
                  onClick={onProjectClick}
                  className="w-full bg-creation-gradient text-white py-3 rounded-xl font-bold flex items-center justify-center gap-2 hover:brightness-110 transition-all"
                >
                  <Zap className="w-5 h-5 fill-current" />
                  Open in Studio
                </button>
                <div className="flex gap-3 w-full">
                  <button className="flex-1 bg-surface-container-high py-2.5 rounded-xl text-white hover:bg-surface-container-highest transition-colors flex items-center justify-center gap-2 text-xs font-medium">
                    <Download className="w-4 h-4" />
                    Download
                  </button>
                  <button className="flex-1 bg-surface-container-high py-2.5 rounded-xl text-white hover:bg-surface-container-highest transition-colors flex items-center justify-center gap-2 text-xs font-medium">
                    <Share2 className="w-4 h-4" />
                    Share
                  </button>
                </div>
              </div>
            </div>
            <div className="p-5">
              <div className="flex justify-between items-start mb-1">
                <h3 className="text-lg font-bold text-white tracking-tight">{project.title}</h3>
                <MoreVertical className="w-5 h-5 text-on-surface-variant hover:text-primary cursor-pointer transition-colors" />
              </div>
              <div className="flex items-center gap-2 text-on-surface-variant text-xs">
                <Calendar className="w-3 h-3" />
                <span>Created {project.date}</span>
                <span className="mx-1 opacity-30">•</span>
                <span>{project.quality}</span>
              </div>
            </div>
          </motion.div>
        ))}

        <motion.div 
          whileHover={{ scale: 1.02 }}
          className="flex flex-col items-center justify-center border-2 border-dashed border-outline-variant/30 rounded-xl aspect-video hover:border-primary/50 hover:bg-surface-container-low transition-all cursor-pointer group"
        >
          <div className="flex flex-col items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-surface-container-high flex items-center justify-center group-hover:bg-primary/20 transition-colors">
              <Plus className="w-6 h-6 text-on-surface-variant group-hover:text-primary" />
            </div>
            <span className="text-on-surface-variant font-medium group-hover:text-primary transition-colors">Start New Project</span>
          </div>
        </motion.div>
      </div>

      <div className="flex justify-center mt-16 mb-8">
        <button className="px-8 py-3 bg-surface-container-high text-white font-semibold rounded-xl hover:bg-surface-container-highest transition-all active:scale-95">
          Load more projects
        </button>
      </div>
    </div>
  );
}
