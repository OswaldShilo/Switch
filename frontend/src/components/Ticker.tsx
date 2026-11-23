const FACTS = [
  'Bank connected',
  'Data encrypted end-to-end',
  'Consent expires in 90 days — renew or revoke anytime',
  'No passwords ever stored',
  'Works with Claude, ChatGPT, and other AI assistants',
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
