import { useMemo, useState } from 'react';
import { Braces, Calculator, Download, Grid2x2, Hash, List, Search, Sigma } from 'lucide-react';
import { useStore } from '@/store/useStore';
import { PageHead } from '@/components/PageHead';
import { EmptyState } from '@/components/EmptyState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { downloadText } from '@/lib/hp/bytes';
import { cx } from '@/lib/format';
import type { PrimeVariable } from '@/lib/hp/types';

const TYPE_ICON = {
  real: Hash,
  complex: Sigma,
  list: List,
  matrix: Grid2x2,
  unknown: Braces,
} as const;

type Filter = 'all' | 'real' | 'complex' | 'list' | 'matrix';

export function VariablesPage() {
  const snapshot = useStore((s) => s.snapshot);
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');

  const variables = snapshot?.variables ?? [];
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return variables.filter((variable) => {
      if (filter !== 'all' && variable.type !== filter) return false;
      return !needle || variable.name.toLowerCase().includes(needle) || variable.display.toLowerCase().includes(needle);
    });
  }, [variables, filter, query]);

  const exportVariables = () => {
    if (!snapshot) return;
    downloadText(
      'primedev-variables.json',
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          source: snapshot.source,
          settings: snapshot.settings,
          variables: snapshot.variables,
        },
        null,
        2,
      ),
      'application/json',
    );
  };

  return (
    <div className="page">
      <PageHead
        eyebrow="Workspace state"
        title="Variables"
        description="Values captured with the last backup."
        actions={
          <>
            <Button variant="outline" onClick={exportVariables} disabled={!variables.length}>
              <Download size={14} /> Export values
            </Button>
          </>
        }
      />

      {!snapshot ? (
        <Card className="p-0">
          <EmptyState
            icon={<Braces size={22} />}
            title="No variables loaded"
            text="Variables are part of the calculator snapshot. Start a demo session to explore the intended layout."
          />
        </Card>
      ) : (
        <>
          <div className="files-toolbar">
            <div className="relative min-w-[200px] max-w-[330px] flex-1">
              <Search size={14} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" />
              <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search variables…" className="h-9 pl-9" />
            </div>
            <ToggleGroup type="single" value={filter} onValueChange={(value) => value && setFilter(value as Filter)}>
              {(['all', 'real', 'complex', 'list', 'matrix'] as Filter[]).map((value) => (
                <ToggleGroupItem key={value} value={value} className="text-[11px] capitalize">{value}</ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>

          {filtered.length === 0 ? (
            <Card className="p-0">
              <EmptyState
                icon={<Braces size={22} />}
                title={variables.length ? 'No variables match' : 'No decoded variables'}
                text={
                  variables.length
                    ? 'Try clearing the search or switching the type filter.'
                    : 'This backup did not include decodable values. The legacy integer/list parsers are being ported next; raw LIST/MATRIX files still appear in Files.'
                }
              />
            </Card>
          ) : (
            <div className="var-grid">
              {filtered.map((variable) => (
                <VariableCard key={variable.name} variable={variable} />
              ))}
            </div>
          )}

          {Object.keys(snapshot.settings).length > 0 ? (
            <details className="vars-settings">
              <summary>Calculator settings ({Object.keys(snapshot.settings).length})</summary>
              <div className="vars-settings-grid">
                {Object.entries(snapshot.settings).map(([key, value]) => (
                  <div key={key} className="vars-setting">
                    <span>{key}</span>
                    <span>{value}</span>
                  </div>
                ))}
              </div>
            </details>
          ) : null}

          <div className="vars-captured">
            <Calculator size={13} />
            {snapshot.source === 'demo' ? 'Demo data' : snapshot.source === 'emulator' ? 'Emulator backup' : 'Live backup'} · {new Date(snapshot.receivedAt).toLocaleString()}
          </div>
        </>
      )}
    </div>
  );
}

function VariableCard({ variable }: { variable: PrimeVariable }) {
  const Icon = TYPE_ICON[variable.type] ?? Braces;
  return (
    <div className="var-card">
      <div className="var-head">
        <span className="var-icon">
          <Icon size={14} />
        </span>
        <span className="var-name">{variable.name}</span>
        <span className="var-type">
          <Badge variant="outline" className={cx('font-mono text-[9px] uppercase', variable.type === 'real' && 'text-ok', variable.type === 'complex' && 'text-[#c3a6ff]')}>
            {variable.type}
          </Badge>
        </span>
      </div>
      <div className="var-value">{variable.display}</div>
      {variable.size ? <div className="var-foot">{variable.size} elements</div> : null}
    </div>
  );
}
