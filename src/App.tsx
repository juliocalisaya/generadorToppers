import { useCallback, useEffect, useRef, useState } from 'react';
import type * as opentype from 'opentype.js';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import { TopperControls } from './components/TopperControls';
import { TopperViewer3D } from './components/TopperViewer3D';
import {
  buildTopperGeometry,
  exportTopperTo3MFBlob,
  loadFontFromUrls,
  parseFontFromBuffer,
} from './engine/topperEngine';
import {
  FONTS_DATABASE,
  getFontCandidateUrls,
  toFontSlug,
} from './engine/fontsDatabase';
import { decodeDesignFromUrl, encodeDesignToUrl } from './engine/shareConfig';
import type { FontOption, TopperBuildResult, TopperParams } from './engine/types';

const INITIAL_FONTS: FontOption[] = FONTS_DATABASE.map((item) => ({
  id: toFontSlug(item.name),
  name: item.name,
  family: item.family,
  category: item.category,
  label: item.label,
  urls: getFontCandidateUrls(item),
}));

const DEFAULT_PARAMS: TopperParams = {
  texto: "MaCali's",
  anchoTotalMm: 120,
  grosorTopperMm: 3.0,
  espaciadoLetrasMm: 0,
  unionModo: 'conector',
  alturaConectorMm: 3.5,
  soporteModo: 'abajo',
  largoSoporteMm: 50,
  cantidadSoportes: 0,
  profundidadAtrasMm: 30,
  cantidadSoportesAtras: 2,
  fondoActivo: false,
  fondoOffsetMm: 3.0,
  grosorFondoMm: 2.0,
};

function sanitizeFilename(name: string): string {
  return (
    name
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'topper-macalis'
  );
}

const VALID_FONT_IDS = new Set(INITIAL_FONTS.map((f) => f.id));

export function App() {
  const [initialShared] = useState(() =>
    decodeDesignFromUrl(window.location.search, DEFAULT_PARAMS, VALID_FONT_IDS)
  );

  const [params, setParams] = useState<TopperParams>(
    initialShared?.params ?? DEFAULT_PARAMS
  );
  const [fonts, setFonts] = useState<FontOption[]>(INITIAL_FONTS);
  const [selectedFontId, setSelectedFontId] = useState<string>(
    initialShared?.fontId ?? 'pacifico'
  );
  const [previewColor, setPreviewColor] = useState<string>(
    initialShared?.textColor ?? '#f59e0b'
  );
  const [fondoColor, setFondoColor] = useState<string>(
    initialShared?.fondoColor ?? '#27272a'
  );

  const fontCacheRef = useRef<Map<string, opentype.Font>>(new Map());
  const [activeFont, setActiveFont] = useState<opentype.Font | null>(null);
  const [isLoadingFont, setIsLoadingFont] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(
    initialShared?.customFontMissing
      ? 'El diseño compartido usaba una fuente personalizada; se cargó Pacifico por defecto.'
      : null
  );
  const [buildResult, setBuildResult] = useState<TopperBuildResult | null>(null);

  // Load selected font
  useEffect(() => {
    let cancelled = false;
    const fontOpt = fonts.find((f) => f.id === selectedFontId);
    if (!fontOpt) return;

    const cached = fontCacheRef.current.get(fontOpt.id);
    if (cached) {
      setActiveFont(cached);
      setIsLoadingFont(false);
      setErrorMsg(null);
      return;
    }

    if (fontOpt.urls.length === 0) return;

    setIsLoadingFont(true);
    setErrorMsg(null);

    loadFontFromUrls(fontOpt.urls)
      .then((loaded) => {
        if (cancelled) return;
        fontCacheRef.current.set(fontOpt.id, loaded);
        setActiveFont(loaded);
        setIsLoadingFont(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setIsLoadingFont(false);
        setErrorMsg(
          err instanceof Error ? err.message : 'Error al cargar la tipografía'
        );
      });

    return () => {
      cancelled = true;
    };
  }, [selectedFontId, fonts]);

function disposeBuildResult(res: TopperBuildResult | null) {
  if (!res) return;
  res.viewerTextGeometry.dispose();
  res.viewerBaseGeometry?.dispose();
  res.viewerStakeGeometries.forEach((g) => g.dispose());
  res.exportTextGeometry.dispose();
  res.exportBaseGeometry?.dispose();
  res.exportStakeGeometries.forEach((g) => g.dispose());
}

  // Rebuild 3D geometry whenever font or params change (with cleanup of previous BufferGeometries)
  useEffect(() => {
    if (!activeFont) return;

    const timer = window.setTimeout(() => {
      try {
        const result = buildTopperGeometry(activeFont, params);
        setBuildResult((prev) => {
          disposeBuildResult(prev);
          return result;
        });
        setErrorMsg(null);
      } catch (err: unknown) {
        setErrorMsg(
          err instanceof Error
            ? `Error geométrico: ${err.message}`
            : 'Error al generar la geometría 3D'
        );
      }
    }, 45);

    return () => window.clearTimeout(timer);
  }, [activeFont, params]);

  // Dispose geometries on unmount
  useEffect(() => {
    return () => {
      setBuildResult((prev) => {
        disposeBuildResult(prev);
        return null;
      });
    };
  }, []);

  const handlePatchParams = useCallback((patch: Partial<TopperParams>) => {
    setParams((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleUploadFont = useCallback(async (file: File) => {
    try {
      const buffer = await file.arrayBuffer();
      const parsed = parseFontFromBuffer(buffer);
      const id = `custom-${Date.now()}`;
      const cleanName = file.name.replace(/\.(ttf|otf)$/i, '');
      fontCacheRef.current.set(id, parsed);
      setFonts((prev) => [
        {
          id,
          name: cleanName,
          family: cleanName,
          category: 'custom',
          label: 'Fuente personalizada',
          urls: [],
          isCustom: true,
        },
        ...prev,
      ]);
      setSelectedFontId(id);
      setActiveFont(parsed);
      setErrorMsg(null);
    } catch {
      setErrorMsg('El archivo seleccionado no es una fuente TTF/OTF válida.');
    }
  }, []);

  const handleDownload3mf = useCallback(async () => {
    if (!buildResult) return;
    const blob = await exportTopperTo3MFBlob(buildResult, previewColor, fondoColor);
    const filename = `${sanitizeFilename(params.texto)}-${params.anchoTotalMm}mm.3mf`;
    saveAs(blob, filename);
  }, [buildResult, previewColor, fondoColor, params.texto, params.anchoTotalMm]);

  const handleDownloadZip = useCallback(async () => {
    if (!buildResult) return;
    const baseName = `${sanitizeFilename(params.texto)}-${params.anchoTotalMm}mm`;
    const threemfBlob = await exportTopperTo3MFBlob(buildResult, previewColor, fondoColor);
    const fontName =
      fonts.find((f) => f.id === selectedFontId)?.name ?? selectedFontId;

    const infoTxt = [
      `MaCali's Topper Studio - Especificaciones`,
      `========================================`,
      `Texto: ${params.texto}`,
      `Tipografía: ${fontName}`,
      `Medidas finales: ${buildResult.metrics.anchoMm} x ${buildResult.metrics.altoTotalMm} x ${buildResult.metrics.grosorTotalMm} mm`,
      `Alto solo texto: ${buildResult.metrics.altoTextoMm} mm`,
      `Unión de letras: ${params.unionModo}`,
      `Fondo relleno: ${params.fondoActivo ? `Sí (offset ${params.fondoOffsetMm}mm, espesor ${params.grosorFondoMm}mm)` : 'No'}`,
      `Soporte: ${params.soporteModo}`,
      `Piezas/Islas: ${buildResult.metrics.islasCount}`,
      `Orientación 3MF: Apoyado plano sobre Z=0 listo para laminar.`,
    ].join('\n');

    const zip = new JSZip();
    zip.file(`${baseName}.3mf`, threemfBlob);
    zip.file(`${baseName}-info.txt`, infoTxt);
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    saveAs(zipBlob, `${baseName}.zip`);
  }, [buildResult, fonts, params, selectedFontId, previewColor, fondoColor]);

  const handleCopyShareLink = useCallback(async (): Promise<boolean> => {
    const shareUrl = encodeDesignToUrl({
      v: 1,
      params,
      fontId: selectedFontId,
      textColor: previewColor,
      fondoColor,
    });
    window.history.replaceState(null, '', shareUrl);
    try {
      await navigator.clipboard.writeText(shareUrl);
      return true;
    } catch {
      window.prompt('Copiá este enlace para compartir tu diseño:', shareUrl);
      return true;
    }
  }, [params, selectedFontId, previewColor, fondoColor]);

  return (
    <div className="h-screen w-screen flex flex-col lg:flex-row bg-zinc-950 text-zinc-100 overflow-hidden">
      <TopperControls
        params={params}
        onChange={handlePatchParams}
        fonts={fonts}
        selectedFontId={selectedFontId}
        onSelectFont={setSelectedFontId}
        onUploadFont={handleUploadFont}
        previewColor={previewColor}
        onChangeColor={setPreviewColor}
        fondoColor={fondoColor}
        onChangeFondoColor={setFondoColor}
        metrics={buildResult?.metrics ?? null}
        onDownload3mf={handleDownload3mf}
        onDownloadZip={handleDownloadZip}
        onCopyShareLink={handleCopyShareLink}
        canExport={Boolean(buildResult)}
      />
      <TopperViewer3D
        buildResult={buildResult}
        previewColor={previewColor}
        fondoColor={fondoColor}
        isLoadingFont={isLoadingFont}
        errorMsg={errorMsg}
      />
    </div>
  );
}

export default App;

