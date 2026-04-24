import pc from 'picocolors';

export const colors = {
  success: pc.green,
  error: pc.red,
  warning: pc.yellow,
  info: pc.cyan,
  dim: pc.dim,
  bold: pc.bold,
  underline: pc.underline,
};

export function success(msg: string): void {
  console.log(colors.success('✓') + ' ' + msg);
}

export function error(msg: string): void {
  console.error(colors.error('✗') + ' ' + msg);
}

export function warning(msg: string): void {
  console.log(colors.warning('⚠') + ' ' + msg);
}

export function info(msg: string): void {
  console.log(colors.info('ℹ') + ' ' + msg);
}

export function log(msg: string): void {
  console.log(msg);
}

export function dim(msg: string): void {
  console.log(colors.dim(msg));
}

export function header(msg: string): void {
  console.log('\n' + colors.bold(msg) + '\n');
}

export function table(headers: string[], rows: string[][]): void {
  const colWidths = headers.map((h, i) => 
    Math.max(h.length, ...rows.map(r => (r[i] ?? '').length))
  );

  const headerRow = headers.map((h, i) => h.padEnd(colWidths[i] ?? 0)).join('  ');
  console.log(colors.bold(headerRow));
  console.log(colWidths.map(w => '-'.repeat(w ?? 0)).join('  '));

  rows.forEach(row => {
    console.log(row.map((cell, i) => (cell || '').padEnd(colWidths[i] ?? 0)).join('  '));
  });
}
