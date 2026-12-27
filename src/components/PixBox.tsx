import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { gerarPixCopiaECola } from '../lib/pix';
import { brl } from '../lib/format';

interface Props {
  chave: string;
  titular: string;
  cidade: string;
  valor: number;
  codigo: string;
}

export function PixBox({ chave, titular, cidade, valor, codigo }: Props) {
  const payload = useMemo(
    () =>
      gerarPixCopiaECola({
        chave,
        titular,
        cidade,
        valor,
        txid: codigo.replace(/[^A-Za-z0-9]/g, ''),
      }),
    [chave, titular, cidade, valor, codigo],
  );
  const [qr, setQr] = useState<string>('');
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    QRCode.toDataURL(payload, { margin: 1, width: 240 }).then(setQr).catch(() => setQr(''));
  }, [payload]);

  async function copiar(texto: string) {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      window.prompt('Copie o código:', texto);
    }
  }

  return (
    <div className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-sm">
      <p className="text-sm text-slate-600">Valor a pagar</p>
      <p className="text-3xl font-bold text-emerald-700">{brl(valor)}</p>
      <p className="mt-2 text-sm text-slate-600">
        Titular: <strong className="text-slate-800">{titular}</strong>
      </p>
      <p className="text-sm text-slate-600">
        Chave Pix (CPF): <strong className="break-all text-slate-800">{chave}</strong>
      </p>

      <button
        type="button"
        onClick={() => copiar(chave)}
        className="mt-3 min-h-12 w-full rounded-xl bg-emerald-600 px-4 font-semibold text-white active:scale-[0.99]"
      >
        {copiado ? 'Chave copiada!' : 'Copiar chave Pix'}
      </button>

      <div className="mt-4 flex flex-col items-center gap-2">
        {qr && <img src={qr} alt="QR Code para pagamento Pix" className="h-56 w-56 rounded-lg" />}
        <p className="text-center text-xs text-slate-500">Pague lendo o QR Code no app do seu banco.</p>
      </div>

      <details className="mt-3">
        <summary className="cursor-pointer text-sm font-medium text-emerald-700">Pix Copia e Cola (com o valor)</summary>
        <textarea
          readOnly
          value={payload}
          rows={4}
          className="mt-2 w-full rounded-lg border border-slate-300 p-2 text-xs"
          onFocus={(e) => e.currentTarget.select()}
        />
        <button
          type="button"
          onClick={() => copiar(payload)}
          className="mt-2 min-h-11 w-full rounded-xl border border-emerald-600 px-4 font-semibold text-emerald-700"
        >
          Copiar Pix Copia e Cola
        </button>
      </details>
    </div>
  );
}
