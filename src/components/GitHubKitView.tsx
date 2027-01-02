import { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { GITHUB_KIT_FILES } from '../data/githubKit';

export function GitHubKitView() {
  const [selectedId, setSelectedId] = useState<string>(GITHUB_KIT_FILES[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const active =
    GITHUB_KIT_FILES.find((f) => f.id === selectedId) ?? GITHUB_KIT_FILES[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(active.content);
      setCopiedId(active.id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Clipboard may be restricted
    }
  };

  const handleDownload = () => {
    const blob = new Blob([active.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = active.filename.split('/').pop() ?? 'file.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 animate-panel-fade">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-100">
          Пакет для GitHub: IgnisOS v0.3
        </h1>
        <p className="text-sm text-slate-400 mt-1 max-w-3xl leading-relaxed">
          Готовые файлы для нового репозитория под GitHub Pages (<span className="font-mono text-slate-200">/docs</span>):
          описание на трёх языках (EN / RU / UA), ссылки на источники, лицензия GPL-3.0,
          инструкция по прошивке и автосборка прошивки + WebAssembly-демо через GitHub Actions.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[290px_1fr] gap-6 items-start">
        <nav className="bg-[#111620] border border-[#1E2634] rounded-xl p-2 space-y-1">
          {GITHUB_KIT_FILES.map((file) => {
            const isSelected = file.id === active.id;
            return (
              <button
                key={file.id}
                type="button"
                onClick={() => setSelectedId(file.id)}
                className={`w-full text-left px-3.5 py-2.5 rounded-lg transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#182233] text-slate-100'
                    : 'text-slate-400 hover:bg-[#171E2B] hover:text-slate-200'
                }`}
              >
                <div className="text-sm font-medium">{file.label}</div>
                <div className="text-[11px] font-mono text-slate-500 mt-0.5 truncate">
                  {file.filename}
                </div>
              </button>
            );
          })}
        </nav>

        <section className="bg-[#111620] border border-[#1E2634] rounded-xl overflow-hidden">
          <div className="p-5 border-b border-[#1E2634] flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-slate-100">{active.filename}</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Скопируйте или скачайте файл и положите в указанный путь в вашем репозитории.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopy}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#182233] border border-[#2C374C] text-slate-200 hover:border-amber-500/60 transition-colors cursor-pointer whitespace-nowrap"
              >
                {copiedId === active.id ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Скопировано</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Копировать</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-amber-500 text-[#0B0E14] hover:bg-amber-400 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Скачать файл</span>
              </button>
            </div>
          </div>

          <div className="bg-[#090D14] p-5 overflow-x-auto max-h-[560px]">
            <pre className="text-xs font-mono leading-relaxed text-slate-200 whitespace-pre">
              <code>{active.content}</code>
            </pre>
          </div>
        </section>
      </div>

      {/* Quick setup note for /docs Pages */}
      <section className="bg-[#111620] border border-[#1E2634] rounded-xl p-5 space-y-2">
        <h2 className="text-sm font-semibold text-slate-100">
          Быстрый запуск на GitHub (учитывая выбранный /docs)
        </h2>
        <ol className="text-xs text-slate-400 space-y-1.5 list-decimal list-inside leading-relaxed">
          <li>
            Создайте форк <span className="font-mono text-slate-200">coldjunction/IronOS-HS02A</span> и переименуйте его в <span className="font-mono text-slate-200">IgnisOS</span>.
          </li>
          <li>
            Замените <span className="font-mono text-slate-200">&lt;your-username&gt;</span> и <span className="font-mono text-slate-200">&lt;repo&gt;</span> в <span className="font-mono text-slate-200">README.md / .ru.md / .uk.md</span> на ваш логин GitHub.
          </li>
          <li>
            Добавьте <span className="font-mono text-slate-200">.github/workflows/build.yml</span> — при каждом пуше в <span className="font-mono text-slate-200">main</span> соберутся <span className="font-mono text-slate-200">IgnisOS_v0.3_HS02A_EN_firmware.bin</span> и обновлённый <span className="font-mono text-slate-200">docs/demo/index.html</span> для GitHub Pages.
          </li>
          <li>
            Для выпуска релиза создайте тег <span className="font-mono text-slate-200">v0.3</span> — Actions автоматически прикрепит готовый <span className="font-mono text-slate-200">.bin</span> в Releases, а описание можно скопировать из <span className="font-mono text-slate-200">RELEASE_v0.3.md</span>.
          </li>
        </ol>
      </section>
    </div>
  );
}
