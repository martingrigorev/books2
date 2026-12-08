export interface AppUiFont {
  id: string;
  label: string;
  sans: string;
  display: string;
}

export const APP_UI_FONTS: AppUiFont[] = [
  {
    id: 'modern',
    label: 'Modern Sans + Serif',
    sans: '-apple-system, BlinkMacSystemFont, "Segoe UI", "Open Sans", Roboto, Arial, sans-serif',
    display: 'Georgia, "Charter", "Palatino Linotype", "Book Antiqua", Palatino, serif',
  },
  {
    id: 'open-sans',
    label: 'Open Sans',
    sans: '"Open Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif',
    display: '"Open Sans", Georgia, serif',
  },
  {
    id: 'roboto',
    label: 'Roboto',
    sans: '"Roboto", -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif',
    display: '"Roboto", Georgia, serif',
  },
  {
    id: 'verdana',
    label: 'Verdana',
    sans: 'Verdana, Geneva, Tahoma, sans-serif',
    display: 'Verdana, Geneva, Tahoma, sans-serif',
  },
  {
    id: 'tahoma',
    label: 'Tahoma',
    sans: 'Tahoma, Verdana, Geneva, sans-serif',
    display: 'Tahoma, Verdana, Geneva, sans-serif',
  },
  {
    id: 'segoe',
    label: 'Segoe UI',
    sans: '"Segoe UI", -apple-system, BlinkMacSystemFont, "Open Sans", sans-serif',
    display: '"Segoe UI", -apple-system, BlinkMacSystemFont, "Open Sans", sans-serif',
  },
  {
    id: 'arial',
    label: 'Arial',
    sans: 'Arial, "Helvetica Neue", Helvetica, sans-serif',
    display: 'Arial, "Helvetica Neue", Helvetica, sans-serif',
  },
  {
    id: 'trebuchet',
    label: 'Trebuchet MS',
    sans: '"Trebuchet MS", "Segoe UI", Verdana, sans-serif',
    display: '"Trebuchet MS", "Segoe UI", Verdana, sans-serif',
  },
  {
    id: 'georgia',
    label: 'Georgia',
    sans: 'Georgia, "Charter", "Times New Roman", serif',
    display: 'Georgia, "Charter", "Times New Roman", serif',
  },
  {
    id: 'palatino',
    label: 'Palatino',
    sans: '"Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif',
    display: '"Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif',
  },
  {
    id: 'times',
    label: 'Times New Roman',
    sans: '"Times New Roman", Times, Georgia, serif',
    display: '"Times New Roman", Times, Georgia, serif',
  },
  {
    id: 'mono',
    label: 'Monospace',
    sans: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace',
    display: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace',
  },
];

export function getAppUiFont(id: string | null | undefined): AppUiFont {
  return APP_UI_FONTS.find((f) => f.id === id) || APP_UI_FONTS[0];
}
