import { useRef, useState, useCallback, useEffect } from "react";
import { Maximize, Minimize } from "lucide-react";
import { usePageTitle } from "../hooks/usePageTitle";

export function ProcurementReport() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  usePageTitle("Procurement Report");

  const toggleFullscreen = useCallback(() => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen();
    } else {
      document.exitFullscreen();
    }
  }, []);

  useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", handler);
    return () => document.removeEventListener("fullscreenchange", handler);
  }, []);

  const Icon = isFullscreen ? Minimize : Maximize;

  return (
    <div className="flex flex-col h-[calc(100vh-3rem-1.5rem)]">
      <div className="flex items-center justify-between mb-2">
        <h1 className="text-lg font-semibold text-gray-800">Procurement Report</h1>
        <button
          onClick={toggleFullscreen}
          className="p-1.5 rounded-md hover:bg-gray-100 text-gray-500 hover:text-gray-700 transition-colors"
          title={isFullscreen ? "Exit fullscreen" : "View fullscreen"}
        >
          <Icon className="h-4 w-4" />
        </button>
      </div>
      <div ref={containerRef} className="flex-1 min-h-0 bg-white rounded-lg shadow-sm border">
        <iframe
          title="Procurement Report"
          src={`https://app.powerbi.com/reportEmbed?reportId=${import.meta.env.VITE_POWERBI_REPORT_ID}&autoAuth=true&ctid=fe82a67c-faa7-4d9a-bbfa-7d25b7047b41`}
          width="100%"
          height="100%"
          frameBorder="0"
          allowFullScreen={true}
        />
      </div>
    </div>
  );
}
