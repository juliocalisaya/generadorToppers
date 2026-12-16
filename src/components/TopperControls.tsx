import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Download,
  FileArchive,
  Link2,
  Search,
  Share2,
  Sparkles,
  Type,
  Upload,
} from 'lucide-react';
import type { FontCategory } from '../engine/fontsDatabase';
import type {
  FontOption,
  SupportMode,
  TopperMetrics,
  TopperParams,
  UnionMode,
} from '../engine/types';

interface TopperControlsProps {
  params: TopperParams;
  onChange: (patch: Partial<TopperParams>) => void;
  fonts: FontOption[];
  selectedFontId: string;
  onSelectFont: (id: string) => void;
  onUploadFont: (file: File) => void;
  previewColor: string;
  onChangeColor: (color: string) => void;
  fondoColor: string;
  onChangeFondoColor: (color: string) => void;
  metrics: TopperMetrics | null;
  onDownload3mf: () => void;
  onDownloadZip: () => void;
  onCopyShareLink: () => Promise<boolean>;
  canExport: boolean;
}

const PRESET_TEXTS = ["MaCali's", 'Feliz Cumple', 'Sofía', 'Mi Jardín'];

const COLOR_SWATCHES = [
  { label: 'Dorado PLA', hex: '#f59e0b' },
  { label: 'Negro Mate', hex: '#27272a' },
  { label: 'Blanco Seda', hex: '#f4f4f5' },
  { label: 'Rosa Pastel', hex: '#f472b6' },
  { label: 'Cobre', hex: '#d97706' },
];

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  onChange: (val: number) => void;
}

const SliderRow: React.FC<SliderRowProps> = ({
  label,
  value,
  min,
  max,
  step,
  unit = 'mm',
  onChange,
}) => (
  <div className="space-y-1.5">
    <div className="flex items-center justify-between text-xs">
      <span className="text-zinc-300">{label}</span>
      <span className="font-mono text-amber-400 font-medium">
        {value.toFixed(step < 1 ? 1 : 0)} {unit}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="w-full"
    />
  </div>
);

export const TopperControls: React.FC<TopperControlsProps> = ({
  params,
  onChange,
  fonts,
  selectedFontId,
  onSelectFont,
  onUploadFont,
  previewColor,
  onChangeColor,
  fondoColor,
  onChangeFondoColor,
  metrics,
  onDownload3mf,
  onDownloadZip,
  onCopyShareLink,
  canExport,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [fontSearch, setFontSearch] = useState('');
  const [fontCategory, setFontCategory] = useState<'all' | FontCategory | 'custom'>('all');
  const [linkCopied, setLinkCopied] = useState(false);

  const handleShareClick = async () => {
    const ok = await onCopyShareLink();
    if (ok) {
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2500);
    }
  };

  const filteredFonts = useMemo(() => {
    const q = fontSearch.trim().toLowerCase();
    return fonts.filter((f) => {
      if (fontCategory !== 'all' && f.category !== fontCategory) return false;
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.label.toLowerCase().includes(q)
      );
    });
  }, [fonts, fontSearch, fontCategory]);

  const unionModes: { id: UnionMode; label: string; desc: string }[] = [
    { id: 'conector', label: 'Conector', desc: 'Puentes automáticos' },
    { id: 'auto-juntar', label: 'Unir', desc: 'Junta letras y palabras' },
    { id: 'sin-union', label: 'Libre', desc: 'Sin unión' },
  ];

  const supportModes: { id: SupportMode; label: string }[] = [
    { id: 'abajo', label: 'Abajo (Estacas)' },
    { id: 'atras', label: 'Atrás (Estacas)' },
    { id: 'ninguno', label: 'Sin soportes' },
  ];

  const showStakesControls = params.soporteModo === 'abajo';
  const showRearControls = params.soporteModo === 'atras';

  return (
    <aside className="w-full lg:w-[390px] shrink-0 h-full bg-zinc-900/95 border-r border-zinc-800 flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h1 className="text-sm font-semibold text-zinc-100 tracking-tight">
              MaCali&apos;s Topper Studio
            </h1>
            <p className="text-[11px] text-zinc-400">
              Generador paramétrico STL para impresión 3D
            </p>
          </div>
        </div>
        <span className="px-2 py-0.5 rounded bg-zinc-800 border border-zinc-700 text-[10px] font-mono text-zinc-300">
          CAD v1
        </span>
      </div>

      {/* Scrollable Controls */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
        {/* Texto */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
              <Type className="w-3.5 h-3.5 text-amber-400" />
              Texto del Topper
            </label>
            <span className="text-[10px] text-zinc-500">Soporta tildes, ñ y saltos de línea</span>
          </div>
          <textarea
            rows={2}
            value={params.texto}
            onChange={(e) => onChange({ texto: e.target.value })}
            placeholder="Ej: Feliz Cumple Sofía"
            className="w-full rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-amber-500/70 resize-none"
          />
          <div className="flex flex-wrap gap-1.5">
            {PRESET_TEXTS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => onChange({ texto: preset })}
                className="px-2 py-0.5 rounded bg-zinc-800/80 hover:bg-zinc-700 text-[11px] text-zinc-300 transition-colors"
              >
                {preset}
              </button>
            ))}
          </div>
          {metrics && metrics.missingChars.length > 0 && (
            <div className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-950/50 border border-amber-700/50 text-xs text-amber-200">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                Caracteres no disponibles en esta fuente:{' '}
                <strong className="font-mono">
                  {metrics.missingChars.join(' ')}
                </strong>
              </span>
            </div>
          )}
        </section>

        {/* Fuente Tipográfica */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-zinc-300">
              Tipografía ({filteredFonts.length})
            </label>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1 text-[11px] text-amber-400 hover:text-amber-300 transition-colors cursor-pointer"
            >
              <Upload className="w-3 h-3" />
              Subir .ttf / .otf
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".ttf,.otf"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onUploadFont(file);
                e.target.value = '';
              }}
            />
          </div>

          {/* Search & Category Tabs */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={fontSearch}
              onChange={(e) => setFontSearch(e.target.value)}
              placeholder="Buscar fuente (ej: Pacifico, Gamer, Boda...)"
              className="w-full rounded-lg bg-zinc-950 border border-zinc-800 pl-8 pr-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-amber-500/70"
            />
          </div>

          <div className="flex gap-1 text-[11px]">
            {(
              [
                { id: 'all', label: 'Todas' },
                { id: 'script', label: 'Cursivas' },
                { id: 'imprenta', label: 'Imprenta' },
                { id: 'decorativa', label: 'Decorativas' },
              ] as const
            ).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setFontCategory(cat.id)}
                className={`flex-1 py-1 rounded-md border transition-colors cursor-pointer ${
                  fontCategory === cat.id
                    ? 'bg-amber-500/20 border-amber-500/60 text-amber-200 font-medium'
                    : 'bg-zinc-950/70 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="max-h-44 overflow-y-auto pr-1 space-y-1">
            {filteredFonts.map((f) => {
              const active = f.id === selectedFontId;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onSelectFont(f.id)}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg border transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                    active
                      ? 'bg-amber-500/15 border-amber-500/60 text-amber-200'
                      : 'bg-zinc-950/70 border-zinc-800/80 text-zinc-300 hover:border-zinc-700'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium truncate">{f.name}</div>
                    <div className="text-[10px] text-zinc-500 truncate">{f.label}</div>
                  </div>
                  <span className="shrink-0 px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-[9px] uppercase text-zinc-400">
                    {f.category}
                  </span>
                </button>
              );
            })}
            {filteredFonts.length === 0 && (
              <div className="py-4 text-center text-xs text-zinc-500">
                No se encontraron fuentes con ese filtro.
              </div>
            )}
          </div>
        </section>

        {/* Unión de Letras */}
        <section className="space-y-2.5 pt-2 border-t border-zinc-800/80">
          <label className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
            <Link2 className="w-3.5 h-3.5 text-amber-400" />
            Unión de Letras Separadas
          </label>
          <div className="grid grid-cols-3 gap-1.5">
            {unionModes.map((m) => {
              const active = params.unionModo === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onChange({ unionModo: m.id })}
                  className={`px-2 py-2 rounded-lg border text-center transition-colors ${
                    active
                      ? 'bg-amber-500/15 border-amber-500/60 text-amber-200'
                      : 'bg-zinc-950/70 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                  }`}
                >
                  <div className="text-xs font-medium">{m.label}</div>
                  <div className="text-[10px] text-zinc-500 leading-tight mt-0.5">
                    {m.desc}
                  </div>
                </button>
              );
            })}
          </div>
          {params.unionModo === 'conector' && (
            <SliderRow
              label="Ancho de puente conector"
              value={params.alturaConectorMm}
              min={2.0}
              max={6.0}
              step={0.5}
              onChange={(v) => onChange({ alturaConectorMm: v })}
            />
          )}
        </section>

        {/* Dimensiones */}
        <section className="space-y-3 pt-2 border-t border-zinc-800/80">
          <h2 className="text-xs font-medium text-zinc-300">Dimensiones del Topper</h2>
          <SliderRow
            label="Ancho total"
            value={params.anchoTotalMm}
            min={50}
            max={220}
            step={2}
            onChange={(v) => onChange({ anchoTotalMm: v })}
          />
          <SliderRow
            label="Grosor (extrusión)"
            value={params.grosorTopperMm}
            min={2.0}
            max={6.0}
            step={0.5}
            onChange={(v) => onChange({ grosorTopperMm: v })}
          />
          <SliderRow
            label="Espaciado entre letras"
            value={params.espaciadoLetrasMm}
            min={-5.0}
            max={10.0}
            step={0.5}
            onChange={(v) => onChange({ espaciadoLetrasMm: v })}
          />
        </section>

        {/* Fondo con Offset */}
        <section className="space-y-3 pt-2 border-t border-zinc-800/80">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs font-medium text-zinc-300 block">
                Fondo relleno (Contorno)
              </span>
              <span className="text-[10px] text-zinc-500">
                Une todas las letras, puntos y acentos
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={params.fondoActivo}
              onClick={() => onChange({ fondoActivo: !params.fondoActivo })}
              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                params.fondoActivo ? 'bg-amber-500' : 'bg-zinc-700'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-zinc-950 shadow transition-transform ${
                  params.fondoActivo ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {params.fondoActivo && (
            <div className="space-y-3 pt-1">
              <SliderRow
                label="Offset del contorno"
                value={params.fondoOffsetMm}
                min={1.5}
                max={8.0}
                step={0.5}
                onChange={(v) => onChange({ fondoOffsetMm: v })}
              />
              {params.soporteModo === 'atras' ? (
                <div className="text-[11px] text-zinc-400 bg-zinc-950/70 border border-zinc-800/80 rounded-lg px-2.5 py-2">
                  Modo enrasado (estacas atrás): el fondo toma el mismo espesor que las letras (
                  <span className="text-amber-400 font-mono">{params.grosorTopperMm.toFixed(1)} mm</span>
                  ) para imprimirse juntos sobre la cama.
                </div>
              ) : (
                <SliderRow
                  label="Espesor del fondo"
                  value={params.grosorFondoMm}
                  min={1.5}
                  max={6.0}
                  step={0.5}
                  onChange={(v) => onChange({ grosorFondoMm: v })}
                />
              )}
            </div>
          )}
        </section>

        {/* Soportes */}
        <section className="space-y-3 pt-2 border-t border-zinc-800/80">
          <label className="text-xs font-medium text-zinc-300 block">
            Posición de Soportes
          </label>
          <div className="grid grid-cols-3 gap-1.5">
            {supportModes.map((s) => {
              const active = params.soporteModo === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onChange({ soporteModo: s.id })}
                  className={`px-2 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-amber-500/15 border-amber-500/60 text-amber-200'
                      : 'bg-zinc-950/70 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                  }`}
                >
                  {s.label}
                </button>
              );
            })}
          </div>

          {showStakesControls && (
            <div className="space-y-3 pt-1">
              <div className="text-[11px] text-zinc-400">
                Ancho fijo: <span className="text-zinc-200 font-mono">3.5 mm</span> · Espesor:{' '}
                <span className="text-zinc-200 font-mono">
                  {params.fondoActivo ? `${params.grosorFondoMm.toFixed(1)} mm (fondo)` : `${params.grosorTopperMm.toFixed(1)} mm (letra)`}
                </span>
              </div>
              <SliderRow
                label="Alto / Largo de estaca"
                value={params.largoSoporteMm}
                min={30}
                max={90}
                step={2}
                onChange={(v) => onChange({ largoSoporteMm: v })}
              />
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-300">Cantidad de estacas</span>
                <div className="flex gap-1">
                  {[0, 1, 2, 3].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => onChange({ cantidadSoportes: n })}
                      className={`px-2 py-1 rounded text-[11px] font-mono border transition-colors cursor-pointer ${
                        params.cantidadSoportes === n
                          ? 'bg-amber-500/20 border-amber-500/60 text-amber-200'
                          : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {n === 0 ? 'Auto' : n}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {showRearControls && (
            <div className="space-y-3 pt-1">
              <div className="text-[11px] text-zinc-400">
                Estacas niveladas fijas de{' '}
                <span className="text-zinc-200 font-mono">3 × 3 mm</span>
              </div>
              <SliderRow
                label="Largo hacia atrás"
                value={params.profundidadAtrasMm}
                min={15}
                max={60}
                step={1}
                onChange={(v) => onChange({ profundidadAtrasMm: v })}
              />
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-300">Cantidad de estacas</span>
                <div className="flex gap-1">
                  {[1, 2, 3].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => onChange({ cantidadSoportesAtras: n })}
                      className={`px-2.5 py-1 rounded text-[11px] font-mono border transition-colors cursor-pointer ${
                        params.cantidadSoportesAtras === n
                          ? 'bg-amber-500/20 border-amber-500/60 text-amber-200'
                          : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Colores de Filamento (3MF Multicolor) */}
        <section className="space-y-3 pt-2 border-t border-zinc-800/80">
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-zinc-300 block">
              {params.fondoActivo ? 'Color de las Letras' : 'Color del Topper (y estacas)'}
            </span>
            <div className="flex items-center gap-2">
              {COLOR_SWATCHES.map((swatch) => (
                <button
                  key={swatch.hex}
                  type="button"
                  title={swatch.label}
                  onClick={() => onChangeColor(swatch.hex)}
                  style={{ backgroundColor: swatch.hex }}
                  className={`w-6 h-6 rounded-full border-2 transition-transform cursor-pointer ${
                    previewColor.toLowerCase() === swatch.hex.toLowerCase()
                      ? 'border-amber-400 scale-110'
                      : 'border-zinc-700 hover:scale-105'
                  }`}
                />
              ))}
              <input
                type="color"
                value={previewColor}
                onChange={(e) => onChangeColor(e.target.value)}
                title="Elegir color personalizado"
                className="w-6 h-6 rounded-full bg-transparent border border-zinc-700 cursor-pointer overflow-hidden p-0"
              />
            </div>
          </div>

          {params.fondoActivo && (
            <div className="space-y-1.5">
              <span className="text-xs font-medium text-zinc-300 block">
                Color del Fondo (y estacas)
              </span>
              <div className="flex items-center gap-2">
                {COLOR_SWATCHES.map((swatch) => (
                  <button
                    key={swatch.hex}
                    type="button"
                    title={swatch.label}
                    onClick={() => onChangeFondoColor(swatch.hex)}
                    style={{ backgroundColor: swatch.hex }}
                    className={`w-6 h-6 rounded-full border-2 transition-transform cursor-pointer ${
                      fondoColor.toLowerCase() === swatch.hex.toLowerCase()
                        ? 'border-amber-400 scale-110'
                        : 'border-zinc-700 hover:scale-105'
                    }`}
                  />
                ))}
                <input
                  type="color"
                  value={fondoColor}
                  onChange={(e) => onChangeFondoColor(e.target.value)}
                  title="Elegir color de fondo personalizado"
                  className="w-6 h-6 rounded-full bg-transparent border border-zinc-700 cursor-pointer overflow-hidden p-0"
                />
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Footer Export Actions */}
      <div className="p-4 border-t border-zinc-800 bg-zinc-950/60 space-y-2">
        <div className="flex gap-2">
          <button
            type="button"
            disabled={!canExport}
            onClick={onDownload3mf}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:pointer-events-none text-zinc-950 font-semibold text-sm transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Descargar Topper (.3mf)
          </button>
          <button
            type="button"
            disabled={!canExport}
            onClick={onDownloadZip}
            title="Descargar 3MF + ficha técnica en ZIP"
            className="px-3 py-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 disabled:pointer-events-none text-zinc-200 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <FileArchive className="w-4 h-4" />
            .zip
          </button>
        </div>
        <button
          type="button"
          onClick={handleShareClick}
          className={`w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
            linkCopied
              ? 'bg-emerald-950/70 border-emerald-600/60 text-emerald-300'
              : 'bg-zinc-900 hover:bg-zinc-800 border-zinc-800 text-zinc-300'
          }`}
        >
          {linkCopied ? (
            <>
              <Check className="w-3.5 h-3.5" />
              ¡Link del diseño copiado!
            </>
          ) : (
            <>
              <Share2 className="w-3.5 h-3.5 text-amber-400" />
              Compartir diseño (Copiar link)
            </>
          )}
        </button>
      </div>
    </aside>
  );
};

