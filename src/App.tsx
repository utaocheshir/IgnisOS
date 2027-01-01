// IgnisOS v0.3 — Main web shell hosting the exact compiled C++ WASM firmware demo
import { useState } from 'react';
import { FirmwareDemoView } from './components/FirmwareDemoView';
import { GitHubKitView } from './components/GitHubKitView';
import { HardwareSpecsView } from './components/HardwareSpecsView';
import { PatchesView } from './components/PatchesView';
import { FW_NAME, FW_VERSION } from './types/firmware';

type StudioTab = 'simulator' | 'patches' | 'specs' | 'github';

export function App() {
  const [activeTab, setActiveTab] = useState<StudioTab>('simulator');

  return (
    <div className="min-h-screen bg-[#0B0E14] text-slate-100 flex flex-col">
      <header className="border-b border-[#1E2634] bg-[#0B0E14]/95 sticky top-0 z-20 backdrop-blur-sm">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <span className="text-base font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0">
            {FW_NAME}{' '}
            <span className="text-amber-400 font-mono text-sm font-semibold">
              {FW_VERSION}
            </span>
          </span>

          <nav className="flex items-center gap-6 overflow-x-auto">
            {(
              [
                { id: 'simulator', label: 'Эмулятор (WASM)' },
                { id: 'patches', label: 'Прошивка и патчи' },
                { id: 'specs', label: 'Схема и расчёты' },
                { id: 'github', label: 'GitHub и Actions' },
              ] as { id: StudioTab; label: string }[]
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-2 text-sm font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-amber-500 text-slate-100'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <a
            href="./demo/index.html"
            target="_blank"
            rel="noreferrer"
            className="shrink-0 hidden sm:inline-flex px-4 py-2 rounded-lg text-xs font-semibold bg-amber-500 text-[#0B0E14] hover:bg-amber-400 transition-colors whitespace-nowrap"
          >
            Открыть демо
          </a>
        </div>
      </header>

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-5 sm:px-8 py-6">
        {activeTab === 'simulator' && <FirmwareDemoView />}
        {activeTab === 'patches' && <PatchesView />}
        {activeTab === 'specs' && <HardwareSpecsView />}
        {activeTab === 'github' && <GitHubKitView />}
      </main>
    </div>
  );
}
export default App;
