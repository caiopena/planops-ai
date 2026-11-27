import { useRef, useState } from "react";
import { BrainCircuit, Database, Upload, KeyRound, Save, Check, ShieldCheck } from "lucide-react";
import Papa from "papaparse";
import type { DataRow } from "@/data/sampleData";
import { normalizeRow } from "@/lib/stats";

interface Props {
  onLoadSample: () => void;
  onLoadCsv: (rows: DataRow[], fileName: string) => void;
}

export default function Header({ onLoadSample, onLoadCsv }: Props) {
  const [keyInput, setKeyInput] = useState(localStorage.getItem("planops_gemini_key") || "");
  const [saved, setSaved] = useState(false);
  const [showCustomKey, setShowCustomKey] = useState(false);
  const [loadingSample, setLoadingSample] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleSaveKey = () => {
    localStorage.setItem("planops_gemini_key", keyInput.trim());
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  };

  const handleFile = (file: File) => {
    Papa.parse<Record<string, unknown>>(file, {
      header: true,
      skipEmptyLines: true,
      delimiter: "",
      complete: (res) => {
        const cleaned = res.data
          .map(normalizeRow)
          .filter((row) => Object.values(row).some((val) => String(val ?? "").trim() !== ""));
        if (cleaned.length > 0) {
          onLoadCsv(cleaned, file.name);
        }
      },
    });
  };

  const handleLoadOfficialSample = async () => {
    setLoadingSample(true);
    try {
      const response = await fetch("/transmissoes_esportivas.csv");
      if (!response.ok) throw new Error("CSV oficial não encontrado em /public");
      const csvText = await response.text();

      Papa.parse<Record<string, unknown>>(csvText, {
        header: true,
        skipEmptyLines: true,
        delimiter: "",
        complete: (res) => {
          const cleaned = res.data
            .map(normalizeRow)
            .filter((row) => Object.values(row).some((val) => String(val ?? "").trim() !== ""));
          if (cleaned.length > 0) {
            onLoadCsv(cleaned, "transmissoes_esportivas.csv (50 transmissões)");
          } else {
            onLoadSample();
          }
          setLoadingSample(false);
        },
        error: () => {
          onLoadSample();
          setLoadingSample(false);
        },
      });
    } catch {
      onLoadSample();
      setLoadingSample(false);
    }
  };

  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-30">
      <div className="px-5 py-3 flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#EA1D2C] flex items-center justify-center shadow-sm">
            <BrainCircuit className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#1E1E1E] leading-tight">
              PlanOps <span className="text-[#EA1D2C]">AI</span>
            </h1>
            <p className="text-xs text-gray-500 leading-tight">
              Inteligência Operacional & Análise de Dados com IA — Talk to your CSV
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="flex items-center gap-1.5 text-xs bg-green-50 text-green-700 border border-green-200 px-2.5 py-1.5 rounded-lg font-medium">
            <ShieldCheck className="w-3.5 h-3.5" />
            {keyInput.trim() ? "Chave customizada ativa" : "IA Conectada"}
          </span>

          <button
            onClick={() => setShowCustomKey((s) => !s)}
            className="text-xs text-gray-500 hover:text-[#1E1E1E] underline px-1"
            title="Opcional: usar sua própria Google Gemini API Key"
          >
            {showCustomKey ? "Fechar" : "Chave própria"}
          </button>

          {showCustomKey && (
            <div className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1">
              <KeyRound className="w-3.5 h-3.5 text-gray-400" />
              <input
                type="password"
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                placeholder="Cole sua Gemini API Key"
                className="bg-transparent text-xs w-44 outline-none text-[#1E1E1E]"
              />
              <button
                onClick={handleSaveKey}
                className="flex items-center gap-1 text-xs bg-[#EA1D2C] text-white px-2 py-0.5 rounded hover:bg-[#c81724]"
              >
                {saved ? <Check className="w-3 h-3" /> : <Save className="w-3 h-3" />}
                {saved ? "Salvo" : "Salvar"}
              </button>
            </div>
          )}

          <button
            onClick={handleLoadOfficialSample}
            disabled={loadingSample}
            className="flex items-center gap-2 text-sm bg-gray-900 text-white px-3.5 py-2 rounded-lg hover:bg-gray-800 transition-colors shadow-sm disabled:opacity-60"
          >
            <Database className="w-4 h-4" />
            {loadingSample ? "Carregando..." : "Base Transmissões (50)"}
          </button>

          <button
            onClick={() => fileRef.current?.click()}
            className="flex items-center gap-2 text-sm bg-white border border-gray-300 text-[#1E1E1E] px-3.5 py-2 rounded-lg hover:bg-gray-50 transition-colors"
          >
            <Upload className="w-4 h-4" />
            Upload CSV
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".csv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
              e.target.value = "";
            }}
          />
        </div>
      </div>
    </header>
  );
}