import { AppIcon } from '@/components/AppIcon';
import { useStore } from '@/store/useStore';

const FALLBACK_ICONS = ['function', 'stats-1var', 'python', 'geometry', 'solve', 'spreadsheet'];

export function MockScreen() {
  const snapshot = useStore((s) => s.snapshot);
  const apps = snapshot?.apps.slice(0, 6) ?? [];
  const icons = apps.length >= 6 ? apps.map((app) => app.icon) : FALLBACK_ICONS;

  return (
    <div className="mock-screen" aria-label="Demo calculator screen">
      <div className="mock-status">
        <span>10:42</span>
        <span>DEMO · 100%</span>
      </div>
      <div className="mock-title">HP Prime</div>
      <div className="mock-sub">Rendered preview · no hardware</div>
      <div className="mock-grid">
        {icons.slice(0, 6).map((icon, index) => (
          <AppIcon key={`${icon}-${index}`} icon={icon} size="sm" className="!h-full !w-full !rounded-[3px]" />
        ))}
      </div>
      <div className="mock-foot">
        <span>PRIMEDEV</span>
        <span>V2 LINK</span>
      </div>
    </div>
  );
}
