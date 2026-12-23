const FACTS = [
  'Switch can’t move your money',
  'Stop sharing at any time',
  'Every figure shows its working',
  'Bills that vary are marked as estimates',
  'Try it with sample data first',
];

export function Ticker() {
  const line = FACTS.join('   ·   ');
  return (
    <div className="w-full bg-muted border-t border-b border-city-border py-2 overflow-hidden select-none">
      <div className="whitespace-nowrap text-[11px] font-mono text-muted-foreground">
        <span className="animate-marquee">
          {line}
          <span className="mx-8" />
          {line}
          <span className="mx-8" />
        </span>
      </div>
    </div>
  );
}
