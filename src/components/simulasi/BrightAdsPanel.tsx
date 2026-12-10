'use client';

import {
  DIGITAL,
  DISCLAIMER,
  DISPENSERS,
  DISPENSER_BY_ID,
  FORMAT,
  KLASIFIKASI_AREA,
  KREATIF,
  PERINGATAN,
  PERSETUJUAN,
  PESAN,
  STATUS,
  TERLINDUNGI,
  kelayakan,
  nilai,
  statusDispenser,
  type BrightAdsView,
  type FormatStatis,
  type ProtectedId,
  type Status,
  type Varian,
} from '@/lib/simulasi/brightads';

interface Props {
  view: BrightAdsView;
  onChange: (patch: Partial<BrightAdsView>) => void;
  onClose: () => void;
}

const VARIAN: Array<[Varian, string]> = [
  ['mati', 'Mati'],
  ['standar', 'Standar'],
  ['diperluas', 'Diperluas'],
];

/**
 * Panel BrightAds Forecourt Media: tampilan iklan dan lapisan HSSE, konfigurasi statis atau digital,
 * materi kreatif, pemilihan dispenser, kelayakan dan status persetujuan, serta pemeriksaan area
 * terlindungi. Semua konfigurasi konseptual.
 */
export default function BrightAdsPanel({ view, onChange, onClose }: Props) {
  const d = view.dipilih ? DISPENSER_BY_ID.get(view.dipilih) ?? null : null;
  const terpasang = d ? view.terpasang.includes(d.id) : false;
  const digital = view.konfigurasi === 'digital';
  const formats = Object.keys(FORMAT) as FormatStatis[];

  const penilaian = d
    ? digital
      ? null
      : formats.map((f) => ({ f, n: nilai(d, f, view.varian[f]) }))
    : null;
  const konflik = new Set<ProtectedId>();
  penilaian?.forEach(({ n }) => n?.konflik.forEach((k) => konflik.add(k)));
  // Pratinjau global: varian yang menutup komponen terlindungi di dispenser mana pun.
  const konflikGlobal = !digital && formats.some((f) => DISPENSERS.some((x) => (nilai(x, f, view.varian[f])?.konflik.length ?? 0) > 0));

  return (
    <section
      aria-labelledby="judul-brightads"
      className="pointer-events-auto flex max-h-full min-h-0 flex-col overflow-hidden rounded-3xl bg-white shadow-[0_20px_60px_rgb(6_11_20/0.3)] ring-1 ring-black/5"
    >
      <header className="flex items-start gap-3 border-b border-line px-5 pt-4 pb-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold tracking-[0.12em] text-brand-red-strong uppercase">BrightAds · Forecourt Media</p>
          <h2 id="judul-brightads" className="mt-1 text-lg leading-tight font-extrabold tracking-[-0.02em]">
            Iklan di dispenser BBM
          </h2>
          <p className="mt-1 text-[13px] leading-snug font-semibold text-muted italic">{PESAN}</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Tutup BrightAds" className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-canvas">
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M3 3l8 8M11 3l-8 8" />
          </svg>
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-3 pb-5 [scrollbar-width:thin]">
        <div className="grid grid-cols-2 gap-2">
          <Toggle label="Tampilkan iklan" on={view.iklan} onChange={(v) => onChange({ iklan: v })} />
          <Toggle label="Lapisan HSSE" on={view.hsse} onChange={(v) => onChange({ hsse: v })} />
        </div>

        <Legend />

        <Group title="Konfigurasi">
          <Segmented
            label="Konfigurasi media"
            value={view.konfigurasi}
            options={[
              ['statis', 'Statis'],
              ['digital', 'Digital (konseptual)'],
            ]}
            onChange={(v) => onChange({ konfigurasi: v })}
          />
          {digital ? (
            <FormatNote nama={DIGITAL.nama} en={DIGITAL.en} ringkas={DIGITAL.ringkas} status="bersyarat" />
          ) : (
            <ul className="mt-2.5 flex flex-col gap-2.5">
              {formats.map((f) => (
                <li key={f}>
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-sm font-bold">
                      {FORMAT[f].nama} <span className="text-xs font-semibold text-subtle">{FORMAT[f].en}</span>
                    </p>
                  </div>
                  <p className="text-xs leading-snug text-subtle">{FORMAT[f].ringkas}</p>
                  <Segmented
                    small
                    label={`Varian ${FORMAT[f].nama}`}
                    value={view.varian[f]}
                    options={VARIAN.map(([v, l]) => [v, v === 'mati' ? l : `${l}: ${FORMAT[f].varian[v].label}`])}
                    onChange={(v) => onChange({ varian: { ...view.varian, [f]: v } })}
                  />
                </li>
              ))}
            </ul>
          )}
          {konflikGlobal && !d && <Restricted items={[]} />}
        </Group>

        <Group title="Materi kreatif">
          <div role="radiogroup" aria-label="Materi kreatif" className="grid grid-cols-2 gap-2">
            {KREATIF.map((k) => {
              const on = view.kreatif === k.id;
              return (
                <button
                  key={k.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => onChange({ kreatif: k.id })}
                  className={`flex min-h-11 items-center gap-2 rounded-xl px-2.5 py-1.5 text-left ring-1 transition-colors ${on ? 'ring-2 ring-[#101828]' : 'ring-line hover:bg-canvas'}`}
                >
                  <span aria-hidden="true" className="h-7 w-9 shrink-0 rounded-md ring-1 ring-black/10" style={{ background: `linear-gradient(90deg, ${k.aksen} 0 18%, ${k.bg} 18%)` }} />
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-bold">{k.merek}</span>
                    <span className="block truncate text-[11px] text-subtle">{k.judul}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </Group>

        <Group title="Dispenser">
          <p className="-mt-1 mb-2 text-xs text-subtle">Klik dispenser di adegan atau pilih di sini. Lingkaran penuh = dipasangi iklan.</p>
          <div className="grid grid-cols-6 gap-1.5">
            {DISPENSERS.map((x) => {
              const s = view.terpasang.includes(x.id) ? statusDispenser(x, view) : kelayakan(x).status;
              const on = view.dipilih === x.id;
              const pasang = view.terpasang.includes(x.id);
              return (
                <button
                  key={x.id}
                  type="button"
                  aria-pressed={on}
                  aria-label={`Dispenser ${x.id}, ${STATUS[s].en}${pasang ? ', dipasangi iklan' : ''}`}
                  onClick={() => onChange({ dipilih: on ? null : x.id })}
                  className={`tnum flex min-h-10 flex-col items-center justify-center rounded-lg text-xs font-bold ring-1 ${on ? 'bg-[#101828] text-white ring-[#101828]' : 'ring-line hover:bg-canvas'}`}
                >
                  {x.id}
                  <span
                    aria-hidden="true"
                    className="mt-0.5 size-2 rounded-full"
                    style={pasang ? { background: STATUS[s].warna } : { boxShadow: `inset 0 0 0 1.5px ${STATUS[s].warna}` }}
                  />
                </button>
              );
            })}
          </div>
          {view.dipilih && (
            <button type="button" onClick={() => onChange({ dipilih: null })} className="mt-2 text-xs font-semibold text-brand-blue hover:underline">
              Kembali ke tampak seluruh pulau pompa
            </button>
          )}
        </Group>

        {d && (
          <div className="mt-4 rounded-2xl bg-canvas p-3.5 ring-1 ring-line">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-subtle">Pulau pompa {d.pulau}</p>
                <h3 className="text-base font-extrabold">Dispenser {d.id}</h3>
              </div>
              <StatusChip status={terpasang ? statusDispenser(d, view) : kelayakan(d).status} />
            </div>
            <p className="mt-1.5 text-xs leading-snug text-muted">{kelayakan(d).alasan}</p>
            <label className="mt-2.5 flex min-h-10 cursor-pointer items-center gap-2.5 text-sm font-semibold">
              <input
                type="checkbox"
                className="size-4 accent-[#101828]"
                checked={terpasang}
                onChange={(e) =>
                  onChange({ terpasang: e.target.checked ? [...view.terpasang, d.id] : view.terpasang.filter((id) => id !== d.id), iklan: e.target.checked ? true : view.iklan })
                }
              />
              Pasang media di dispenser ini
            </label>

            {terpasang && (
              <ul className="mt-1 flex flex-col gap-1.5">
                {digital ? (
                  <li className="rounded-xl bg-white p-2.5 ring-1 ring-line">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-bold">{DIGITAL.nama}</p>
                      <StatusChip status="bersyarat" small />
                    </div>
                    <p className="mt-1 text-xs font-semibold text-muted">Bersyarat pada:</p>
                    <ul className="mt-0.5 list-disc pl-4 text-xs leading-snug text-muted">
                      {DIGITAL.syarat.map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ul>
                  </li>
                ) : (
                  penilaian?.map(({ f, n }) => (
                    <li key={f} className="rounded-xl bg-white p-2.5 ring-1 ring-line">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold">{FORMAT[f].nama}</p>
                        {n ? <StatusChip status={n.status} small /> : <span className="text-xs font-semibold text-subtle">Tidak dipasang</span>}
                      </div>
                      {n && n.konflik.length > 0 && <p className="mt-1 text-xs font-semibold text-[#b4232a]">Menutupi: {n.konflik.map((k) => TERLINDUNGI[k]).join(', ')}</p>}
                      {n?.catatan.map((c) => (
                        <p key={c} className="mt-1 text-xs leading-snug text-muted">
                          {c}
                        </p>
                      ))}
                    </li>
                  ))
                )}
              </ul>
            )}
            {terpasang && konflik.size > 0 && <Restricted items={[...konflik].map((k) => TERLINDUNGI[k])} />}

            <p className="mt-3 text-xs font-bold tracking-[0.08em] text-subtle uppercase">Status persetujuan</p>
            <ul className="mt-1 flex flex-col gap-1">
              {PERSETUJUAN.map((p) => (
                <li key={p} className="flex items-center justify-between gap-2 text-xs">
                  <span>{p}</span>
                  <span className="shrink-0 rounded-full bg-white px-2 py-0.5 font-semibold text-subtle ring-1 ring-line">Belum diajukan</span>
                </li>
              ))}
            </ul>

            <div className="mt-3">
              <Toggle label="Periksa area terlindungi" on={view.inspeksi} onChange={(v) => onChange({ inspeksi: v })} />
            </div>
            {view.inspeksi && (
              <ul className="mt-2 grid grid-cols-1 gap-1 text-xs">
                {(Object.keys(TERLINDUNGI) as ProtectedId[]).map((k) => {
                  const tertutup = terpasang && konflik.has(k);
                  return (
                    <li key={k} className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2">
                        <span aria-hidden="true" className="size-2.5 rounded-sm" style={{ background: STATUS.dibatasi.warna, opacity: tertutup ? 1 : 0.45 }} />
                        {TERLINDUNGI[k]}
                      </span>
                      <span className={`font-semibold ${tertutup ? 'text-[#b4232a]' : 'text-[#13723c]'}`}>{tertutup ? 'Tertutup media' : 'Bebas halangan'}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        <div className="mt-4 rounded-xl bg-[#f6f7f9] p-3 text-xs leading-relaxed text-muted ring-1 ring-line">
          <p className="font-bold text-[#101828]">Klasifikasi area berbahaya</p>
          {KLASIFIKASI_AREA.tervalidasi ? (
            <p>Zona merah transparan di sekitar pompa mengikuti data klasifikasi yang sudah divalidasi.</p>
          ) : (
            <p>Data klasifikasi area berbahaya yang tervalidasi belum tersedia, jadi zona bahaya tidak digambar. Simulasi tidak mengasumsikan jarak zona.</p>
          )}
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-subtle">{DISCLAIMER}</p>
      </div>
    </section>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-4">
      <h3 className="mb-2 text-xs font-bold tracking-[0.08em] text-subtle uppercase">{title}</h3>
      {children}
    </div>
  );
}

function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="flex min-h-10 w-full items-center justify-between gap-2 rounded-xl px-3 text-sm font-semibold ring-1 ring-line hover:bg-canvas"
    >
      {label}
      <span aria-hidden="true" className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${on ? 'bg-[#101828]' : 'bg-[#d0d5dd]'}`}>
        <span className={`absolute top-0.5 size-4 rounded-full bg-white shadow transition-[left] ${on ? 'left-[18px]' : 'left-0.5'}`} />
      </span>
    </button>
  );
}

function Segmented<T extends string>({ label, value, options, onChange, small = false }: { label: string; value: T; options: Array<[T, string]>; onChange: (v: T) => void; small?: boolean }) {
  return (
    <div role="radiogroup" aria-label={label} className="mt-1.5 flex gap-1 rounded-xl bg-canvas p-1 ring-1 ring-line">
      {options.map(([v, l]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          title={l}
          onClick={() => onChange(v)}
          className={`min-h-8 flex-1 truncate rounded-lg px-2 font-semibold ${small ? 'text-[11px]' : 'text-[13px]'} ${value === v ? 'bg-white shadow-sm ring-1 ring-black/5' : 'text-muted hover:text-[#101828]'}`}
        >
          {small ? l.split(':')[0] : l}
        </button>
      ))}
    </div>
  );
}

function StatusChip({ status, small = false }: { status: Status; small?: boolean }) {
  const s = STATUS[status];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full font-bold ${small ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'}`} style={{ background: s.lembut, color: s.tegas }}>
      <span aria-hidden="true" className="size-2 rounded-full" style={{ background: s.warna }} />
      {s.en}
    </span>
  );
}

function FormatNote({ nama, en, ringkas, status }: { nama: string; en: string; ringkas: string; status: Status }) {
  return (
    <div className="mt-2.5 rounded-xl p-2.5 ring-1 ring-line">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-bold">
          {nama} <span className="text-xs font-semibold text-subtle">{en}</span>
        </p>
        <StatusChip status={status} small />
      </div>
      <p className="mt-1 text-xs leading-snug text-subtle">{ringkas}</p>
      <ul className="mt-1 list-disc pl-4 text-xs leading-snug text-muted">
        {DIGITAL.syarat.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>
    </div>
  );
}

function Restricted({ items }: { items: string[] }) {
  return (
    <div role="alert" className="mt-2.5 rounded-xl bg-[#fdeceb] p-3 ring-1 ring-[#e5484d]/40">
      <p className="text-sm font-extrabold text-[#b4232a]">{PERINGATAN}</p>
      <p className="mt-0.5 text-xs leading-snug text-[#7a1f24]">
        {items.length ? `Varian ini menutupi ${items.join(', ').toLowerCase()}.` : 'Varian yang dipilih menutupi komponen terlindungi di dispenser. Pilih dispenser untuk melihat rinciannya.'}
      </p>
    </div>
  );
}

function Legend() {
  return (
    <ul aria-label="Arti warna" className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-semibold text-muted">
      {(Object.keys(STATUS) as Status[]).map((s) => (
        <li key={s} className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2.5 rounded-sm" style={{ background: STATUS[s].warna }} />
          {s === 'kandidat' ? 'Hijau: kandidat, perlu persetujuan' : s === 'bersyarat' ? 'Kuning: bersyarat, kajian teknis' : 'Merah: area terbatas/keselamatan'}
        </li>
      ))}
    </ul>
  );
}
