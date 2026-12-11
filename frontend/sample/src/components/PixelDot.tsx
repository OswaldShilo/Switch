export function PixelDot({ className = '' }: { className?: string }) {
  return <span className={`inline-block h-2 w-2 ${className}`} style={{ imageRendering: 'pixelated' }} />;
}
