// Gera CSV com BOM e ponto e vírgula, para abrir certo no Excel em português.
export function baixarCsv(nome: string, linhas: (string | number | null)[][]) {
  const escapa = (v: string | number | null) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const conteudo = linhas.map((l) => l.map(escapa).join(';')).join('\r\n');
  const blob = new Blob(['\uFEFF' + conteudo], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${nome}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
