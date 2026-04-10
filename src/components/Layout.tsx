import React from 'react';
import { Bell, Settings, Plus, LayoutGrid, Film, FileText, Sparkles, Share2, HelpCircle, Cloud } from 'lucide-react';
import { motion } from 'motion/react';

interface LayoutProps {
  children: React.ReactNode;
  activePage: string;
  setActivePage: (page: string) => void;
}

export default function Layout({ children, activePage, setActivePage }: LayoutProps) {
  return (
    <div className="min-h-screen bg-background text-white font-sans selection:bg-primary selection:text-primary-container">
      {/* Top Navigation */}
      <header className="fixed top-0 w-full z-50 bg-[#131313] border-b border-outline-variant/10 flex justify-between items-center px-6 h-16">
        <div className="flex items-center gap-8">
          <span className="text-xl font-black tracking-tighter text-white cursor-pointer" onClick={() => setActivePage('library')}>
            The Neon Observatory
          </span>
          <nav className="hidden md:flex gap-6 text-sm font-medium">
            <button 
              onClick={() => setActivePage('library')}
              className={`transition-colors ${activePage === 'library' ? 'text-white border-b-2 border-primary pb-1' : 'text-on-surface-variant hover:text-white'}`}
            >
              Projects
            </button>
            <button 
              onClick={() => setActivePage('studio')}
              className={`transition-colors ${activePage === 'studio' ? 'text-white border-b-2 border-primary pb-1' : 'text-on-surface-variant hover:text-white'}`}
            >
              Studio
            </button>
            <button className="text-on-surface-variant hover:text-white transition-colors">Assets</button>
            <button className="text-on-surface-variant hover:text-white transition-colors">Community</button>
          </nav>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex gap-4 mr-4 text-on-surface-variant">
            <Bell className="w-5 h-5 cursor-pointer hover:text-white transition-colors" />
            <Settings className="w-5 h-5 cursor-pointer hover:text-white transition-colors" />
          </div>
          <button 
            onClick={() => setActivePage('studio')}
            className="bg-primary-container text-white px-5 py-2 rounded-xl font-semibold active:scale-95 transition-all hover:brightness-110"
          >
            Create
          </button>
          <div className="w-8 h-8 rounded-full overflow-hidden border border-outline-variant/20">
            <img 
              src="https://picsum.photos/seed/artist/100/100" 
              alt="Profile" 
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>
      </header>

      {/* Side Navigation */}
      <aside className="fixed left-0 top-16 h-[calc(100vh-64px)] w-20 md:w-64 bg-[#0E0E0E] flex flex-col py-4 gap-2 z-40 transition-all">
        <div className="px-6 mb-8 hidden md:block">
          <div className="flex items-center gap-3 mb-1">
            <div className="w-8 h-8 bg-primary-container rounded-lg flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white leading-none">Project Alpha</h3>
              <p className="text-[10px] text-on-surface-variant/60 uppercase tracking-widest mt-1">Draft v2.4</p>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-1 px-2">
          <NavItem 
            icon={<LayoutGrid className="w-5 h-5" />} 
            label="Timeline" 
            active={activePage === 'orchestrator'} 
            onClick={() => setActivePage('orchestrator')}
          />
          <NavItem 
            icon={<Film className="w-5 h-5" />} 
            label="Scenes" 
            active={activePage === 'studio'} 
            onClick={() => setActivePage('studio')}
          />
          <NavItem icon={<FileText className="w-5 h-5" />} label="Script" />
          <NavItem icon={<Sparkles className="w-5 h-5" />} label="FX" />
          <NavItem icon={<Share2 className="w-5 h-5" />} label="Export" />
        </div>

        <div className="mt-auto px-2 flex flex-col gap-1">
          <button className="hidden md:flex items-center justify-center gap-2 mx-4 mb-4 py-3 bg-surface-container-high hover:bg-surface-container-highest text-primary rounded-xl transition-colors font-semibold">
            <Plus className="w-4 h-4" />
            New Scene
          </button>
          <NavItem icon={<HelpCircle className="w-5 h-5" />} label="Help" />
          <NavItem icon={<Cloud className="w-5 h-5" />} label="Storage" />
        </div>
      </aside>

      {/* Main Content */}
      <main className="ml-20 md:ml-64 pt-16 min-h-screen">
        {children}
      </main>
    </div>
  );
}

function NavItem({ icon, label, active = false, onClick }: { icon: React.ReactNode, label: string, active?: boolean, onClick?: () => void }) {
  return (
    <button 
      onClick={onClick}
      className={`flex items-center gap-4 py-3 px-4 rounded-xl transition-all duration-300 w-full text-left
        ${active ? 'bg-surface-container-high text-white' : 'text-on-surface-variant opacity-70 hover:bg-surface-container hover:opacity-100'}`}
    >
      {icon}
      <span className="hidden md:block text-xs font-medium">{label}</span>
    </button>
  );
}
