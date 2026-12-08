import type { SVGProps } from 'react';
import type { BookFormat } from '../types.ts';

type IconProps = SVGProps<SVGSVGElement>;

export function BrandBooksIcon({ className = 'h-6 w-6', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className={`text-neutral-950 dark:text-white ${className}`} {...props}>
      <rect x="2.5" y="2.5" width="19" height="19" rx="4.5" />
      <path d="M6.5 8.5A1.5 1.5 0 0 1 8 7h2.75A1.25 1.25 0 0 1 12 8.25v9A1.25 1.25 0 0 0 10.75 16H8a1.5 1.5 0 0 0-1.5 1.5v-9Z" />
      <path d="M17.5 8.5A1.5 1.5 0 0 0 16 7h-2.75A1.25 1.25 0 0 0 12 8.25v9A1.25 1.25 0 0 1 13.25 16H16a1.5 1.5 0 0 1 1.5 1.5v-9Z" />
    </svg>
  );
}

export function BookFormatVector({
  className = 'h-4 w-4',
}: {
  format?: BookFormat;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} className={`text-neutral-700 dark:text-neutral-300 ${className}`}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 3.75h8.25L18.75 8.25V19.5a1.5 1.5 0 0 1-1.5 1.5H6a1.5 1.5 0 0 1-1.5-1.5V5.25A1.5 1.5 0 0 1 6 3.75Z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M14.25 3.75v4.5h4.5" />
      <path strokeLinecap="round" d="M8.25 12.75h7.5M8.25 16h5" />
    </svg>
  );
}

export function IconLibrary({ className = 'h-4 w-4', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
      <path d="M4 19.5V5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 10 5v14.5" />
      <path d="M10 19.5V6.5A1.5 1.5 0 0 1 11.5 5h3A1.5 1.5 0 0 1 16 6.5v13" />
      <path d="M16 19.5 18.8 5.8a1.2 1.2 0 0 1 1.4-.9l1.3.3a1.2 1.2 0 0 1 .9 1.4L19.6 20" />
      <path d="M3 19.5h18" />
    </svg>
  );
}

export function IconReading({ className = 'h-4 w-4', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
      <path d="M2.75 6.25A2.25 2.25 0 0 1 5 4h5a2 2 0 0 1 2 2v13a1.75 1.75 0 0 0-1.75-1.75H5a2.25 2.25 0 0 0-2.25 2.25V6.25Z" />
      <path d="M21.25 6.25A2.25 2.25 0 0 0 19 4h-5a2 2 0 0 0-2 2v13a1.75 1.75 0 0 1 1.75-1.75H19a2.25 2.25 0 0 1 2.25 2.25V6.25Z" />
    </svg>
  );
}

export function IconAuthors({ className = 'h-4 w-4', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
      <circle cx="9.5" cy="8" r="3.25" />
      <path d="M3.75 19.25a5.75 5.75 0 0 1 11.5 0" />
      <circle cx="16.75" cy="9" r="2.25" />
      <path d="M16.5 14.5a4.25 4.25 0 0 1 3.75 4.25" />
    </svg>
  );
}

export function IconSeries({ className = 'h-4 w-4', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
      <path d="M12 3.5 3.5 8l8.5 4.5L20.5 8 12 3.5Z" />
      <path d="M3.5 12 12 16.5 20.5 12" />
      <path d="M3.5 16 12 20.5 20.5 16" />
    </svg>
  );
}

export function IconCollections({ className = 'h-4 w-4', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
      <path d="M3.5 6.5A1.75 1.75 0 0 1 5.25 4.75h4.2l1.8 2h7.5A1.75 1.75 0 0 1 20.5 8.5v9.25a1.75 1.75 0 0 1-1.75 1.75H5.25a1.75 1.75 0 0 1-1.75-1.75V6.5Z" />
      <path d="M8.5 13h7" />
    </svg>
  );
}

export function IconFonts({ className = 'h-4 w-4', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
      <path d="M5 6.5V4.75h14V6.5" />
      <path d="M12 4.75v14.5" />
      <path d="M8.75 19.25h6.5" />
    </svg>
  );
}

export function IconSync({ className = 'h-4 w-4', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
      <path d="M4.75 12a7.25 7.25 0 0 1 12.6-4.9L19.25 9" />
      <path d="M19.25 4.75V9H15" />
      <path d="M19.25 12a7.25 7.25 0 0 1-12.6 4.9L4.75 15" />
      <path d="M4.75 19.25V15H9" />
    </svg>
  );
}

export function IconUsersShield({ className = 'h-4 w-4', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
      <path d="M12 3.25 5 6.25v5.5c0 4.5 3 8.15 7 9.25 4-1.1 7-4.75 7-9.25v-5.5l-7-3Z" />
      <path d="m9.5 12.25 1.75 1.75 3.5-3.75" />
    </svg>
  );
}

export function IconSettings({ className = 'h-4 w-4', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3.75v2M12 18.25v2M3.75 12h2M18.25 12h2M6.15 6.15l1.4 1.4M16.45 16.45l1.4 1.4M17.85 6.15l-1.4 1.4M7.55 16.45l-1.4 1.4" />
    </svg>
  );
}

export function IconLanguage({ className = 'h-4 w-4', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
      <circle cx="12" cy="12" r="8.75" />
      <path d="M3.5 12h17" />
      <path d="M12 3.25c2.6 2.5 3.75 5.4 3.75 8.75S14.6 18.25 12 20.75C9.4 18.25 8.25 15.35 8.25 12S9.4 5.75 12 3.25Z" />
    </svg>
  );
}

export function IconUpload({ className = 'h-4 w-4', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
      <path d="M12 15.5V4.5" />
      <path d="m7.75 8.75 4.25-4.25 4.25 4.25" />
      <path d="M4.5 15.5v2.25A1.75 1.75 0 0 0 6.25 19.5h11.5a1.75 1.75 0 0 0 1.75-1.75V15.5" />
    </svg>
  );
}

export function IconSignOut({ className = 'h-4 w-4', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
      <path d="M10 4.5H6.25A1.75 1.75 0 0 0 4.5 6.25v11.5a1.75 1.75 0 0 0 1.75 1.75H10" />
      <path d="M15 8.25 19.25 12 15 15.75" />
      <path d="M19 12H9.5" />
    </svg>
  );
}

export function IconSun({ className = 'h-4 w-4', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.75v2M12 19.25v2M2.75 12h2M19.25 12h2M5.45 5.45l1.4 1.4M17.15 17.15l1.4 1.4M18.55 5.45l-1.4 1.4M6.85 17.15l-1.4 1.4" />
    </svg>
  );
}

export function IconMoon({ className = 'h-4 w-4', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
      <path d="M19.5 14.5A7.75 7.75 0 0 1 9.5 4.5a7.75 7.75 0 1 0 10 10Z" />
    </svg>
  );
}

export function IconSearch({ className = 'h-4 w-4', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
      <circle cx="10.75" cy="10.75" r="6.25" />
      <path d="m15.5 15.5 4.5 4.5" />
    </svg>
  );
}

export function IconMenu({ className = 'h-5 w-5', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" className={className} {...props}>
      <path d="M4 7h16M4 12h16M4 17h12" />
    </svg>
  );
}
