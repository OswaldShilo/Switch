import { Schibsted_Grotesk } from 'next/font/google';

/** The one typeface, on every page. app/layout.tsx sets the variable that font-sans reads. */
export const landingFont = Schibsted_Grotesk({ subsets: ['latin', 'latin-ext'], variable: '--font-schibsted' });
