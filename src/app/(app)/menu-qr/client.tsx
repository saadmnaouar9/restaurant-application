"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Download, ExternalLink } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { useT } from "@/components/i18n-client";

function Qr({ url, label, file }: { url: string; label: string; file: string }) {
  const [src, setSrc] = useState("");
  useEffect(() => { QRCode.toDataURL(url, { width: 480, margin: 2, color: { dark: "#232120", light: "#ffffff" } }).then(setSrc); }, [url]);
  return (
    <div className="card p-4 text-center">
      {src && <img src={src} alt={label} className="mx-auto w-full max-w-[200px]" />}
      <p className="mt-2 font-semibold">{label}</p>
      <a href={src} download={file} className="btn btn-ghost mt-2 w-full py-1.5 text-xs"><Download size={14} />PNG</a>
    </div>
  );
}

export function QrClient({ slug, name, tables }: { slug: string; name: string; tables: number[] }) {
  const { t } = useT();
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(location.origin), []);
  const base = `${origin}/m/${slug}`;
  return (
    <>
      <PageHeader title={t("nav.menu")} sub={name}>
        <a className="btn btn-primary" href={`/m/${slug}`} target="_blank"><ExternalLink size={16} />Preview</a>
      </PageHeader>
      <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">QR codes encode <b>{base || "…"}</b>. For printed QR codes, deploy RestoFlow on your public domain first — a <i>localhost</i> address only works on this computer.</p>
      {origin && (
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(180px,1fr))]">
          <Qr url={base} label="Menu" file={`${slug}-menu.png`} />
          {tables.map((n) => <Qr key={n} url={`${base}?table=${n}`} label={`Table ${n}`} file={`${slug}-table-${n}.png`} />)}
        </div>
      )}
    </>
  );
}
